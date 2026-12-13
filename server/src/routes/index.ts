import { Router } from 'express';
import { authRouter } from './auth.routes';
import { bookingRouter } from './booking.routes';
import { eventRouter } from './event.routes';
import { messageRouter } from './message.routes';
import { ticketRouter } from './ticket.routes';

export const apiRouter = Router();

apiRouter.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

apiRouter.use('/auth', authRouter);
apiRouter.use('/events', eventRouter);
apiRouter.use(bookingRouter);
apiRouter.use(messageRouter);
apiRouter.use(ticketRouter);
