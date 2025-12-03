import {setGlobalOptions} from "firebase-functions";
import {onRequest} from "firebase-functions/https";
import { FieldValue } from "firebase-admin/firestore";
import * as logger from "firebase-functions/logger";

import * as admin from "firebase-admin";
import { fetchWeatherApi } from "openmeteo";

function sanitizeCityInput(input: string): string {
    return input
      .normalize("NFKD")                        // split accents
      .replace(/[\u0300-\u036f]/g, "")          // remove diacritics
      .replace(/[’‘´`]/g, "'")                  // convert curly quotes to straight apostrophe
      .replace(/\s+/g, " ")                     // collapse multiple spaces
      .trim();
}

function normalizeTemperature(value: any): number | null {
    if (value === null || value === undefined) return null;

    const num = Number(value);

    return Number.isFinite(num) ? Math.round(num) : null;
}

admin.initializeApp();
const db = admin.firestore();

setGlobalOptions({ maxInstances: 10 });

export const getCityTemperature = onRequest(async (req, res) => {
    // 1) Only allow GET or POST
    if (req.method !== "GET" && req.method !== "POST") {
      res.status(405).json({
        error: "Only GET and POST requests are supported",
    });
      return;
    }
  
    // 2) Extract city and country from query or body
    const rawCity = (req.query.city ?? (req.body?.city ?? "")).toString().trim();
  
    if (!rawCity) {
      res.status(400).json({ 
        error: "City is required",
    });
      return;
    }
  
    try {
        // 3) Get coordinates and country from City
        const city = sanitizeCityInput(rawCity);
        logger.info("City", {
            city: city,
        })

        const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=10&language=en&format=json`;
        logger.debug("Calling geocoding API URL", {
            geocodingUrl: geoUrl
        });
        const geoResponse = await fetch(geoUrl);

        if (!geoResponse.ok) {
            logger.error("Geocoding API error", { status: geoResponse.status });
            res.status(502).json({ 
                error: "Failed to lookup location. Try again later",
            });
            return;
        }

        const geoJson: any = await geoResponse.json();
        logger.info("Geocoding results", {
            query: city,
            candidates: geoJson.results?.map((r: any) => ({
                name: r.name,
                country: r.country,
                lat: r.latitude,
                lon: r.longitude,
            })),
        });

        if (!geoJson?.results?.length) {
            res.status(404).json({ 
                error: "City not found. Please verify spelling",
            });
            return;
        }

        const firstResult = geoJson.results[0];

        const cityLatitude = firstResult.latitude;
        const cityLongitude = firstResult.longitude;

        // Safe fallback handling
        let country = firstResult.country ?? "Unknown";

        logger.info("Selected location", {
            city: firstResult.name,
            country,
            latitude: cityLatitude,
            longitude: cityLongitude,
        });

        if (cityLatitude === undefined || cityLongitude === undefined) {
            res.status(502).json({ 
                error: "Location found but coordinates missing. Try with a different city",
            });
            return;
        }

        if (!firstResult.country) {
            logger.warn("Country missing for selected result", {
                query: city,
                result: firstResult,
            });
        }

        // 4) Get temperature from Meteo API by using the coordinates
        const params = {
            latitude: cityLatitude,
            longitude: cityLongitude,
            current: ["apparent_temperature", "temperature_2m"],
            timezone: "auto",
            forecast_days: 1,
        };

        const url = "https://api.open-meteo.com/v1/forecast";
        const apiResponse = await fetchWeatherApi(url, params);

        const response = apiResponse[0];


        if (!response) {
            logger.error("Unexpected response from Meteo API");
            res.status(502).json({ 
                error: "Weather data unavailable. Try again later",
            });
            return;
        }

        const current = response.current()!;

        const rawApparent = current.variables(0)!.value();
        const rawTemp = current.variables(1)!.value();

        let apparentTemperature = normalizeTemperature(rawApparent);
        let temperature = normalizeTemperature(rawTemp);

        logger.info("Meteo API response summary", {
            query: city,
            selectedLat: cityLatitude,
            selectedLon: cityLongitude,
            temperaturePayload: {
                apparent: rawApparent,
                actual: rawTemp,
            },
        });
        
        if (apparentTemperature === null) {
            logger.warn("Apparent temperature missing for API response", { city });
        }
            
        if (temperature === null) {
            logger.warn("Temperature missing for API response", { city });
        }

        // 5) Store in FireStore
        await db.collection("temperatures").add({
            city,
            country: country ?? "Unknown",
            latitude: cityLatitude,
            longitude: cityLongitude,
            apparentTemperature,
            temperature,
            createdAt: FieldValue.serverTimestamp(),
        });

        // 6) Return to client
        res.status(200).json({
            city,
            country: country ?? "Unknown",
            apparentTemperature: apparentTemperature ?? "Unavailable",
            temperature: temperature ?? "Unavailable",
        });
    } catch (error: any) {
        logger.error("Error while fetching temperature", {
            message: error?.message,
            stack: error?.stack,
            raw: error,
        });
        res.status(500).json({ 
            error: "Unexpected server error",
        });
    }
  });
