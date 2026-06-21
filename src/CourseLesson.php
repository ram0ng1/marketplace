<?php

namespace Ramon\Marketplace;

use Flarum\Database\AbstractModel;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Aula de um curso. `source` define a origem do vídeo: `embed`
 * (YouTube/Vimeo via video_url) ou `upload` (arquivo self-hosted no
 * disco privado, servido por link assinado).
 *
 * @property int $id
 * @property int $course_id
 * @property string $title
 * @property ?string $description
 * @property int $position
 * @property string $source
 * @property ?string $video_url
 * @property ?string $file_path
 * @property ?string $original_filename
 * @property int $file_size
 * @property ?string $mime_type
 * @property int $duration_seconds
 * @property bool $is_preview
 */
class CourseLesson extends AbstractModel
{
    protected $table = 'marketplace_course_lessons';

    protected $fillable = [
        'course_id', 'title', 'description', 'position',
        'source', 'video_url', 'file_path', 'original_filename',
        'file_size', 'mime_type', 'duration_seconds', 'is_preview',
    ];

    protected $casts = [
        'position'         => 'int',
        'file_size'        => 'int',
        'duration_seconds' => 'int',
        'is_preview'       => 'bool',
    ];

    public function course(): BelongsTo
    {
        return $this->belongsTo(Course::class, 'course_id');
    }

    public function progress(): HasMany
    {
        return $this->hasMany(LessonProgress::class, 'lesson_id');
    }

    public function isUpload(): bool
    {
        return $this->source === 'upload';
    }

    public function isEmbed(): bool
    {
        return $this->source === 'embed';
    }

    /**
     * Segundos de reprodução necessários para concluir a aula, derivados
     * da duração e do percentual mínimo configurado no curso. Cai em 0
     * quando a duração é desconhecida (aula sem metadados ainda).
     */
    public function requiredSeconds(int $thresholdPct): int
    {
        if ($this->duration_seconds <= 0) return 0;
        return (int) ceil($this->duration_seconds * max(1, min(100, $thresholdPct)) / 100);
    }
}
