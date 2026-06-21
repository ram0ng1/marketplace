<?php

namespace Ramon\Marketplace;

use Flarum\Database\AbstractModel;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Curso como entidade independente. É vendido por um ou mais produtos
 * que apontam para ele (Product.course_id); a posse de qualquer um
 * desses produtos libera o acesso. As aulas (CourseLesson) são liberadas
 * em sequência: o comprador só abre a próxima depois de concluir a
 * atual (gating anti-reembolso).
 *
 * @property int $id
 * @property string $title
 * @property ?string $slug
 * @property ?string $overview
 * @property ?string $intro_video_url
 * @property ?string $image
 * @property int $lesson_count
 * @property int $unlock_threshold_pct
 * @property int $heartbeat_interval
 * @property bool $active
 */
class Course extends AbstractModel
{
    protected $table = 'marketplace_courses';

    protected $fillable = [
        'title', 'slug', 'overview', 'intro_video_url', 'image',
        'lesson_count', 'unlock_threshold_pct', 'heartbeat_interval', 'active',
    ];

    protected $casts = [
        'lesson_count'         => 'int',
        'unlock_threshold_pct' => 'int',
        'heartbeat_interval'   => 'int',
        'active'               => 'bool',
    ];

    public function lessons(): HasMany
    {
        return $this->hasMany(CourseLesson::class, 'course_id')->orderBy('position');
    }

    public function products(): HasMany
    {
        return $this->hasMany(Product::class, 'course_id');
    }

    public function firstLesson(): ?CourseLesson
    {
        return $this->lessons()->first();
    }
}
