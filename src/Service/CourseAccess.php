<?php

namespace Ramon\Marketplace\Service;

use Carbon\Carbon;
use Flarum\Settings\SettingsRepositoryInterface;
use Flarum\User\User;
use Ramon\Marketplace\Course;
use Ramon\Marketplace\CourseLesson;
use Ramon\Marketplace\LessonProgress;
use Ramon\Marketplace\Product;

/**
 * Regras de acesso e liberação progressiva de aulas. O curso é
 * desacoplado do catálogo: o acesso vem da posse de QUALQUER produto
 * vinculado ao curso (Product.course_id). A liberação da próxima aula
 * exige a conclusão da anterior — conclusão essa que só acontece com
 * tempo de reprodução contínuo creditado via heartbeats monotônicos.
 * Cada conclusão gera um código único do comprador, que ele digita para
 * abrir a próxima aula (anti-reembolso).
 */
class CourseAccess
{
    /**
     * Tolerância sobre o intervalo de heartbeat. Um avanço de até
     * intervalo * TOLERANCE é creditado como reprodução contínua; saltos
     * maiores (seek) ou retrocessos não creditam tempo.
     */
    protected const HEARTBEAT_TOLERANCE = 1.5;

    /** Margem (segundos) para considerar que o vídeo chegou ao fim. */
    protected const END_TOLERANCE_SECONDS = 2;

    /** @var (callable():int)|null relógio injetável (testes); null = tempo real. */
    protected $clock = null;

    public function setClock(?callable $clock): void
    {
        $this->clock = $clock;
    }

    protected function nowTs(): int
    {
        return $this->clock !== null ? ($this->clock)() : Carbon::now()->getTimestamp();
    }

    public function __construct(
        protected ProductOwnership $ownership,
        protected ?SettingsRepositoryInterface $settings = null,
    ) {}

    /**
     * Cursos podem ser desligados nas configurações ("Tipos de produto
     * disponíveis"): quando off, somem da loja, do checkout e da página de
     * detalhe — exatamente como os tipos de produto desabilitados.
     */
    public function coursesEnabled(): bool
    {
        if (! $this->settings) return true;
        return (bool) $this->settings->get('marketplace.course_enabled', '1');
    }

    public function canAccess(?User $actor, Course $course): bool
    {
        if (! $actor || $actor->isGuest()) return false;
        if (! $this->coursesEnabled()) return false;

        $productIds = Product::query()->where('course_id', $course->id)->pluck('id')->all();
        if (empty($productIds)) return false;

        if (! empty($this->ownership->ownedFromSet($actor, $productIds))) return true;

        return ! empty($this->ownership->grantedFromSet($actor, $productIds));
    }

    /**
     * Estado por aula para o comprador: trancada/aberta, concluída,
     * tempo assistido e — somente quando concluída — o código de
     * desbloqueio. A primeira aula e as marcadas como preview ficam
     * sempre abertas; as demais abrem quando a anterior é concluída.
     *
     * @return array<int, array<string, mixed>>
     */
    public function lessonStates(User $actor, Course $course): array
    {
        $lessons = $course->lessons()->get();

        $progress = LessonProgress::query()
            ->where('user_id', $actor->id)
            ->whereIn('lesson_id', $lessons->pluck('id')->all())
            ->get()
            ->keyBy('lesson_id');

        $states = [];
        $prevCompleted = true;

        foreach ($lessons as $lesson) {
            /** @var ?LessonProgress $p */
            $p = $progress->get($lesson->id);
            $completed = $p !== null && $p->completed;
            $unlocked = $lesson->is_preview || $prevCompleted;

            $states[] = [
                'id'              => (int) $lesson->id,
                'title'           => $lesson->title,
                'description'     => $lesson->description,
                'position'        => (int) $lesson->position,
                'source'          => $lesson->source,
                'is_preview'      => (bool) $lesson->is_preview,
                'duration_seconds'=> (int) $lesson->duration_seconds,
                'unlocked'        => $unlocked,
                'completed'       => $completed,
                'watched_seconds' => $p !== null ? (int) $p->watched_seconds : 0,
                'unlock_code'     => $completed ? $p->unlock_code : null,
                'video_url'       => ($unlocked && $lesson->isEmbed()) ? $lesson->video_url : null,
                'has_video'       => $lesson->isUpload() ? ($lesson->file_path !== null) : ($lesson->video_url !== null),
            ];

            $prevCompleted = $completed;
        }

        return $states;
    }

    /**
     * Credita tempo de reprodução contínuo e, ao atingir o limiar de
     * conclusão, marca a aula como concluída e gera o código único do
     * comprador. Saltos no vídeo não creditam tempo.
     */
    public function recordProgress(User $actor, CourseLesson $lesson, int $reportedPosition): LessonProgress
    {
        $reportedPosition = max(0, $reportedPosition);
        $course = $lesson->course;
        $interval = $course ? max(1, $course->heartbeat_interval) : 10;
        $maxStep = (int) ceil($interval * self::HEARTBEAT_TOLERANCE);

        $progress = LessonProgress::firstOrNew([
            'user_id'   => $actor->id,
            'lesson_id' => $lesson->id,
        ]);

        if (! $progress->exists) {
            $progress->course_id       = $lesson->course_id;
            $progress->watched_seconds = 0;
            $progress->last_position   = 0;
            $progress->completed       = false;
        }

        // Crédito por heartbeat: o avanço na posição do vídeo, MAS limitado
        // (a) ao passo máximo por batida — anti-seek — e (b) ao tempo de
        // RELÓGIO realmente decorrido desde a última batida (× tolerância) —
        // anti-flood: um cliente que dispara heartbeats mais rápido que o
        // tempo real não consegue creditar mais segundos do que se passaram.
        $now = $this->nowTs();
        $delta = $reportedPosition - (int) $progress->last_position;
        if ($delta > 0 && $delta <= $maxStep) {
            $lastBeat = (int) ($progress->last_beat_at ?? 0);
            $wall = ($progress->exists && $lastBeat > 0) ? max(0, $now - $lastBeat) : $maxStep;
            $allowed = max(1, (int) ceil(($wall + 1) * self::HEARTBEAT_TOLERANCE));
            $progress->watched_seconds = (int) $progress->watched_seconds + min($delta, $allowed);
        }
        $progress->last_position = max((int) $progress->last_position, $reportedPosition);
        $progress->last_beat_at = $now;

        // Conclusão exige DUAS condições:
        //  1) tempo contínuo creditado >= limiar (anti-seek; ao menos 70%);
        //  2) a reprodução chegou ao último segundo do vídeo.
        // Assim, pular para o fim (delta grande, não creditado) nunca libera,
        // e o código só aparece de fato quando o vídeo termina.
        $duration = (int) $lesson->duration_seconds;
        $required = $course ? $lesson->requiredSeconds($course->unlock_threshold_pct) : 0;
        $reachedEnd = $duration > 0 && $reportedPosition >= $duration - self::END_TOLERANCE_SECONDS;

        if (! $progress->completed && $required > 0 && $progress->watched_seconds >= $required && $reachedEnd) {
            $progress->completed = true;
            $progress->completed_at = Carbon::now();
            if (! $progress->unlock_code) {
                $progress->unlock_code = bin2hex(random_bytes(8));
            }
        }

        $progress->save();

        return $progress;
    }

    /**
     * Valida o código que abre `$target`. O código aceito é o
     * `unlock_code` da aula imediatamente anterior, gerado para ESTE
     * comprador — o que torna inútil compartilhar códigos entre contas.
     */
    public function validateUnlock(User $actor, CourseLesson $target, string $code): bool
    {
        $code = trim($code);
        if ($code === '') return false;

        $prev = $this->previousLesson($target);
        if (! $prev) return false;

        $progress = LessonProgress::query()
            ->where('user_id', $actor->id)
            ->where('lesson_id', $prev->id)
            ->where('completed', true)
            ->first();

        if (! $progress || ! $progress->unlock_code) return false;

        return hash_equals($progress->unlock_code, $code);
    }

    /**
     * Verdadeiro quando a aula está liberada para o comprador (primeira,
     * preview ou anterior concluída).
     */
    public function isLessonUnlocked(User $actor, CourseLesson $lesson): bool
    {
        if ($lesson->is_preview) return true;

        $prev = $this->previousLesson($lesson);
        if (! $prev) return true;

        return LessonProgress::query()
            ->where('user_id', $actor->id)
            ->where('lesson_id', $prev->id)
            ->where('completed', true)
            ->exists();
    }

    protected function previousLesson(CourseLesson $lesson): ?CourseLesson
    {
        return CourseLesson::query()
            ->where('course_id', $lesson->course_id)
            ->where('position', '<', $lesson->position)
            ->orderByDesc('position')
            ->first();
    }
}
