import { problem } from '@/lib/http';

/** Unknown API addresses answer with JSON too, not with the HTML page of the site. */
async function notFound() {
  return problem(404, 'There is nothing at this address.');
}
export {
  notFound as GET,
  notFound as POST,
  notFound as PUT,
  notFound as PATCH,
  notFound as DELETE,
};
