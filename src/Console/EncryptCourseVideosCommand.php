<?php

namespace Ramon\Marketplace\Console;

use Flarum\Console\AbstractCommand;
use Illuminate\Contracts\Filesystem\Factory as FilesystemFactory;
use Ramon\Marketplace\CourseLesson;
use Ramon\Marketplace\Service\VideoCipher;
use Symfony\Component\Console\Input\InputOption;

/**
 * Cifra EM REPOUSO vídeos de aula que ficaram em texto plano (enviados antes
 * do VideoCipher existir). Idempotente: pula os que já têm o container MPV1.
 * Use `--dry-run` para só listar.
 */
class EncryptCourseVideosCommand extends AbstractCommand
{
    protected const SUBDIR = 'course-videos';

    public function __construct(
        protected FilesystemFactory $filesystem,
        protected VideoCipher $cipher,
    ) {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this
            ->setName('marketplace:encrypt-course-videos')
            ->setDescription('Cifra em repouso vídeos de aula que ainda estão em texto plano.')
            ->addOption('dry-run', null, InputOption::VALUE_NONE, 'Lista o que seria cifrado, sem executar.');
    }

    protected function fire(): int
    {
        $dryRun = (bool) $this->input->getOption('dry-run');

        if (! $this->cipher->available()) {
            $this->error('AES-256-GCM indisponível neste host — nada a fazer.');
            return 1;
        }

        $disk = $this->filesystem->disk('marketplace-private');

        $done = 0;
        $skipped = 0;
        $failed = 0;

        $lessons = CourseLesson::query()
            ->where('source', 'upload')
            ->whereNotNull('file_path')
            ->get();

        foreach ($lessons as $lesson) {
            if (! $lesson instanceof CourseLesson) continue;

            $rel = self::SUBDIR . '/' . basename((string) $lesson->file_path);
            if (! $disk->exists($rel)) {
                $skipped++;
                continue;
            }

            $abs = $disk->path($rel);
            if ($this->cipher->readHeader($abs) !== null) {
                $skipped++;
                continue;
            }

            if ($dryRun) {
                $this->info('Cifraria aula #' . $lesson->id . ' (' . $rel . ')');
                $done++;
                continue;
            }

            try {
                $tmpRel = self::SUBDIR . '/.enc_' . bin2hex(random_bytes(6)) . '.tmp';
                $src = @fopen($abs, 'rb');
                if ($src === false) {
                    $failed++;
                    continue;
                }
                $this->cipher->encryptStreamToFile($src, $disk->path($tmpRel));
                fclose($src);

                $disk->delete($rel);
                $disk->move($tmpRel, $rel);

                $lesson->file_size = (int) ($disk->size($rel) ?: 0);
                $lesson->save();
                $done++;
                $this->info('Cifrada aula #' . $lesson->id);
            } catch (\Throwable $e) {
                $failed++;
                $this->error('Falha na aula #' . $lesson->id . ': ' . $e->getMessage());
            }
        }

        $this->info(sprintf('Concluído: %d cifradas, %d puladas, %d falhas.', $done, $skipped, $failed));
        return $failed > 0 ? 1 : 0;
    }
}
