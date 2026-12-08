import { ForecastApi } from '../src/api/ForecastApi';

const forecast = {
  high: 72,
  low: 55,
  weather: 'Sunny',
  windSpeed: '5 mph',
  humidity: 30,
  precipitationChance: 0,
  icon: null,
};

describe('ForecastApi', () => {
  test('getForecast sends the park and visit date and returns the forecast', async () => {
    const http = {
      get: jest
        .fn()
        .mockResolvedValue({ data: { success: true, data: forecast } }),
    };

    const result = await new ForecastApi(http).getForecast(
      'yose',
      '2026-12-09',
    );

    expect(http.get).toHaveBeenCalledWith('/api/forecast', {
      params: { parkId: 'yose', visitDate: '2026-12-09' },
    });
    expect(result).toEqual(forecast);
  });

  test('getForecast throws the server message when the response is not a success', async () => {
    const http = {
      get: jest.fn().mockResolvedValue({
        data: {
          success: false,
          message: 'Both parkId and visitDate are required',
        },
      }),
    };

    await expect(
      new ForecastApi(http).getForecast('yose', '2026-12-09'),
    ).rejects.toThrow('Both parkId and visitDate are required');
  });
});
