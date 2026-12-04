import express from 'express';
import { createApiRouter, TwinStateStore } from '../server/apiRouter.ts';

const app = express();
const store = new TwinStateStore();

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

const { router } = createApiRouter(store);
app.use('/api', router);
app.use('/', router);

export default app;
