import axios from 'axios';
import type { ApiResponse, FuelPrices, MenuItem, VehicleSpec } from '../types';

export class VehiclesApi {
  constructor(private http: Pick<typeof axios, 'get'> = axios) {}

  getYears(): Promise<MenuItem[]> {
    return this.getMenu('years', {});
  }

  getMakes(year: string): Promise<MenuItem[]> {
    return this.getMenu('makes', { year });
  }

  getModels(year: string, make: string): Promise<MenuItem[]> {
    return this.getMenu('models', { year, make });
  }

  getOptions(year: string, make: string, model: string): Promise<MenuItem[]> {
    return this.getMenu('options', { year, make, model });
  }

  async getVehicle(vehicleId: number): Promise<VehicleSpec> {
    const data = await this.get<{ vehicle: VehicleSpec }>(
      `/api/vehicles/${vehicleId}`,
    );
    return data.vehicle;
  }

  async getFuelPrices(): Promise<FuelPrices> {
    const data = await this.get<{ prices: FuelPrices }>('/api/fuel-prices');
    return data.prices;
  }

  private async getMenu(
    menu: string,
    params: Record<string, string>,
  ): Promise<MenuItem[]> {
    const data = await this.get<{ items: MenuItem[] }>(
      `/api/vehicles/${menu}`,
      params,
    );
    return data.items;
  }

  private async get<T>(url: string, params?: Record<string, string>) {
    const { data } = await this.http.get<ApiResponse<T>>(url, { params });
    if (!data.success) throw new Error(data.message);
    return data.data;
  }
}
