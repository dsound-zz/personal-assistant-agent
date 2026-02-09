import { tool } from 'ai';
import { z } from 'zod';
import { env } from '../config/env.js';

/**
 * Weather data structure returned by OpenWeatherMap API
 */
interface WeatherData {
  main: {
    temp: number;
    feels_like: number;
    humidity: number;
  };
  weather: Array<{
    main: string;
    description: string;
  }>;
  wind: {
    speed: number;
  };
  name: string;
}

/**
 * Fetches current weather for a given city
 */
async function fetchWeather(city: string): Promise<string> {
  const url = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(
    city
  )}&appid=${env.WEATHER_API_KEY}&units=metric`;

  try {
    const response = await fetch(url);
    
    if (!response.ok) {
      throw new Error(`Weather API error: ${response.status}`);
    }

    const data: WeatherData = await response.json();

    // Format the weather data nicely
    return `Weather in ${data.name}:
- Temperature: ${data.main.temp}°C (feels like ${data.main.feels_like}°C)
- Conditions: ${data.weather[0].main} - ${data.weather[0].description}
- Humidity: ${data.main.humidity}%
- Wind Speed: ${data.wind.speed} m/s`;
  } catch (error) {
    return `Failed to fetch weather: ${error instanceof Error ? error.message : 'Unknown error'}`;
  }
}

/**
 * Weather tool for the AI agent
 * The LLM will call this when it needs weather information
 */
export const weatherTool = tool({
  description: 'Get current weather information for a specific city. Use this when the user asks about weather or you need weather context for the briefing.',
  inputSchema: z.object({
    city: z.string().describe('The city name to get weather for (e.g., "New York", "London")'),
  }),
  execute: async ({ city }) => {
    console.log(`🌤️  Fetching weather for ${city}...`);
    return await fetchWeather(city);
  },
});