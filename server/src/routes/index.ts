import { Router } from 'express';
import { databaseIsUp } from '../services/health';
import { streamSeats } from '../services/liveSeats';
import { authRouter } from './auth.routes';
import { bookingRouter } from './booking.routes';
import { eventRouter } from './event.routes';
import { messageRouter } from './message.routes';
import { ticketRouter } from './ticket.routes';

export const apiRouter = Router();

apiRouter.get('/health', async (_req, res) => {
  const up = await databaseIsUp();
  // 503 tells a load balancer or Docker to treat this server as not ready.
  res.status(up ? 200 : 503).json({ status: up ? 'ok' : 'error', db: up ? 'up' : 'down' });
});

apiRouter.get('/live/seats', streamSeats);

apiRouter.use('/auth', authRouter);
apiRouter.use('/events', eventRouter);
apiRouter.use(bookingRouter);
apiRouter.use(messageRouter);
apiRouter.use(ticketRouter);
