import { createServer } from './server.js';

const app = await createServer();
const port = app.get('port') as number;

app.listen(port, () => {
  console.log(`[server] listening on http://localhost:${port}`);
});
