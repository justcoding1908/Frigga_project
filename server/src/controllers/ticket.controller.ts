import type { Request, Response } from 'express';
import type { EventBookingParams } from '../schemas/booking';
import type { CheckInBody } from '../schemas/ticket';
import { checkIn, checkInStats, getTicket } from '../services/ticket.service';

/** GET /events/:id/ticket */
export async function showTicket(req: Request, res: Response) {
  const { id } = req.valid!.params as EventBookingParams;
  res.json({ ticket: await getTicket(id, req.user!.id) });
}

/** GET /events/:id/checkin */
export async function showCheckIns(req: Request, res: Response) {
  const { id } = req.valid!.params as EventBookingParams;
  res.json(await checkInStats(id, req.user!.id));
}

/** POST /events/:id/checkin */
export async function admit(req: Request, res: Response) {
  const { id } = req.valid!.params as EventBookingParams;
  const { code } = req.valid!.body as CheckInBody;
  res.json(await checkIn(id, req.user!.id, code));
}
