import app from 'flarum/common/app';

export function api(
  method: string,
  path: string,
  body?: any,
): Promise<any> {
  return app.request({
    method,
    url: app.forum.attribute('apiUrl') + path,
    body,
  });
}
