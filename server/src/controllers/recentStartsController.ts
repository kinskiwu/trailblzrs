import type { Request, Response } from 'express';
import type { SessionUser } from '../auth.js';
import type { RecentStartsService } from '../services/recentStartsService.js';

export class RecentStartsController {
  constructor(private recentStarts: Pick<RecentStartsService, 'list'>) {
    this.list = this.list.bind(this);
  }

  async list(_req: Request, res: Response) {
    const { userId }: SessionUser = res.locals.user;
    const places = await this.recentStarts.list(userId);
    res.status(200).json({ success: true, data: { places } });
  }
}
