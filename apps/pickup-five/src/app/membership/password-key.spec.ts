import { passwordKey } from './password-key';

it('derives the same password key for equivalent email spellings', async () => {
  const key = await passwordKey(' Jordan@Example.test ', 'sample phrase for local tests');
  expect(key).toBe('Amcx0WeDqAX2iVe934lKxkW5dt6qgvvG+8ZvA2+c0BA=');
});
