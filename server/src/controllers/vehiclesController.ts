import type { Request, Response } from 'express';
import type { MenuItem } from '../types.js';
import type { VehicleService } from '../services/vehicleService.js';
import { ValidationError } from '../utils/httpErrors.js';

const queryParams = <K extends string>(req: Request, names: K[]) => {
  const values = names.map((name) => req.query[name]);
  if (!values.every((value) => typeof value === 'string' && value !== '')) {
    return null;
  }
  return values as string[];
};

export class VehiclesController {
  constructor(
    private vehicleService: Pick<
      VehicleService,
      | 'getYears'
      | 'getMakes'
      | 'getModels'
      | 'getOptions'
      | 'getVehicle'
      | 'getFuelPrices'
    >,
  ) {
    this.getYears = this.getYears.bind(this);
    this.getMakes = this.getMakes.bind(this);
    this.getModels = this.getModels.bind(this);
    this.getOptions = this.getOptions.bind(this);
    this.getVehicle = this.getVehicle.bind(this);
    this.getFuelPrices = this.getFuelPrices.bind(this);
  }

  getYears(_: Request, res: Response) {
    return this.respond(res, async () => ({
      items: await this.vehicleService.getYears(),
    }));
  }

  getMakes(req: Request, res: Response) {
    return this.menu(req, res, ['year'], ([year]) =>
      this.vehicleService.getMakes(year),
    );
  }

  getModels(req: Request, res: Response) {
    return this.menu(req, res, ['year', 'make'], ([year, make]) =>
      this.vehicleService.getModels(year, make),
    );
  }

  getOptions(req: Request, res: Response) {
    return this.menu(
      req,
      res,
      ['year', 'make', 'model'],
      ([year, make, model]) =>
        this.vehicleService.getOptions(year, make, model),
    );
  }

  getVehicle(req: Request<{ id: string }>, res: Response) {
    const vehicleId = Number(req.params.id);
    if (!/^\d+$/.test(req.params.id) || vehicleId <= 0) {
      throw new ValidationError('A numeric vehicle id is required');
    }
    return this.respond(res, async () => ({
      vehicle: await this.vehicleService.getVehicle(vehicleId),
    }));
  }

  getFuelPrices(_: Request, res: Response) {
    return this.respond(res, async () => ({
      prices: await this.vehicleService.getFuelPrices(),
    }));
  }

  private menu<K extends string>(
    req: Request,
    res: Response,
    required: K[],
    lookup: (values: string[]) => Promise<MenuItem[]>,
  ) {
    const values = queryParams(req, required);
    if (!values) {
      throw new ValidationError(
        `Query parameters required: ${required.join(', ')}`,
      );
    }
    return this.respond(res, async () => ({ items: await lookup(values) }));
  }

  private async respond(res: Response, build: () => Promise<object>) {
    res.status(200).json({ success: true, data: await build() });
  }
}
