<?php

namespace Ramon\Marketplace\Api\Controller\Admin;

use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Ramon\Marketplace\NotificationLog;

class ListUserNotificationsController extends AbstractAdminController
{
    protected function process(ServerRequestInterface $request): ResponseInterface
    {
        $userId = (int) ($request->getQueryParams()['id'] ?? 0);

        $rows = NotificationLog::where('user_id', $userId)
            ->orderByDesc('id')
            ->limit(200)
            ->get()
            ->map(fn (NotificationLog $n) => [
                'id'           => $n->id,
                'type'         => $n->type,
                'subject'      => $n->subject,
                'body'         => $n->body,
                'email'        => $n->email,
                'related_type' => $n->related_type,
                'related_id'   => $n->related_id,
                'status'       => $n->status,
                'error'        => $n->error,
                'created_at'   => $n->created_at?->toIso8601String(),
            ]);

        return new JsonResponse(['data' => $rows]);
    }
}
