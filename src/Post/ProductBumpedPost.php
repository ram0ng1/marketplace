<?php

namespace Ramon\Marketplace\Post;

use Carbon\Carbon;
use Flarum\Post\AbstractEventPost;
use Flarum\Post\MergeableInterface;
use Flarum\Post\Post;

/**
 * Post de evento marcando que o anúncio (produto vinculado) foi renovado/subido.
 * Mergeável: bumps consecutivos do mesmo usuário colapsam num único marcador,
 * para não poluir a thread. Espelha o DiscussionRenamedPost do core.
 */
final class ProductBumpedPost extends AbstractEventPost implements MergeableInterface
{
    public static string $type = 'marketplaceProductBumped';

    public function saveAfter(?Post $previous = null): static
    {
        if ($previous instanceof static && $this->user_id === $previous->user_id) {
            $previous->content = $this->content;
            $previous->created_at = $this->created_at;
            $previous->save();

            return $previous;
        }

        $this->save();

        return $this;
    }

    public static function reply(int $discussionId, int $userId): static
    {
        $post = new static();

        $post->content = ['bumped' => true];
        $post->created_at = Carbon::now();
        $post->discussion_id = $discussionId;
        $post->user_id = $userId;

        return $post;
    }
}
