export async function onRequestGet({ env, next }) {
  const page = await next();
  if (!env.DB || !page.ok) return page;

  try {
    const message = await env.DB.prepare('SELECT message FROM cover WHERE id = 1').first('message');
    if (!message) return page;

    return new HTMLRewriter()
      .on('#message', {
        element(element) {
          element.setInnerContent(message);
        }
      })
      .transform(page);
  } catch (error) {
    console.error('Failed to read the cover message', error);
    return page;
  }
}
