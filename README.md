# Project Overview
This mobile application allows users to check real-time temperature data for any city worldwide.
A Firebase Cloud Function fetches fresh weather readings from Open-Meteo, stores them in Firestore for history/analytics, and returns the results to the app.
The React Native frontend (Expo + Tailwind) provides a minimal and user-friendly interface supporting unit conversion and error-aware feedback.

## Architectural Choice: Returning Results vs Client Firestore Query
The temperature lookup feature can be implemented in two ways:
1. Client calls Cloud Function -> Cloud Function returns temperature
2. Client calls Cloud Function → Cloud Function writes to Firestore → Client reads Firestore

Both designs satisfy the coursework requirement that all results are stored in Firestore.
However, I intentionally implemented **Option 1** based on the trade-offs below.

## Option 1: Cloud Function returns result (Chosen Approach)

### Flow
```
Client -> Cloud Function -> Calls Geocoding API + Weather API -> Stores result in Firestore -> Returns temperature result to client
```

### Why this was chosen
This approach provides the **lowest latency**, requires only **one network round-trip**, and keeps the UI logic simple.

### Advantages
- Fastest user experience (one request instead of two)
- No need for the client to manage Firestore queries or document IDs
- Less frontend complexity
- Still fulfils requirement that Firestore records all lookups

### Disadvantages
- If multiple parts of the app later need the same data, they would all call the function rather than reading Firestore directly
- No automatic “real-time update” behaviour unless Firestore is later subscribed to

## Option 2 — Client reads temperature from Firestore

### Flow
```
Client → Cloud Function (writes to Firestore only)
Client → Firestore → Reads latest document for city
```

### Potential Advantages
- Firestore becomes the **single source of truth**
- Makes sense if other features rely on history or live updates (e.g., dashboards, favorite cities, admin view)
- Allows real-time UI updates via onSnapshot()

### Disadvantages (for this specific app)
- Increased network overhead (two calls instead of one)
- Slower user experience
- More complex client logic:
  - Querying Firestore
  - Ordering data
  - Handling permissions rules
- Returning result directly is simpler and more efficient for a one-screen application

## Design Considerations

### Handling User Input for City Names
Inputs are:
- Trimmed
- Sanitised server-side to normalise characters
  - Accents removed (e.g., São Paulo -> Sao Paulo)
  - Curly apostrophes converted to standard `'` (e.g., O’Connor -> O'Connor)
  - Multiple spaces collapsed
- Encoded safely for HTTP using `encodeURIComponent`
- Validated for non-empty strings before requests
- Meaningful backend error messages are propagated to the UI

This prevents malformed queries, ensures external API consistency, avoids failures caused by diacritics or special characters, and improves accuracy of geocoding, while still giving useful feedback to users and avoiding unnecessary Firestore writes.

### Scalability with Thousands of Users

With Option 1:
- Cloud Functions scale horizontally via auto-provisioned instances
- Responses are stateless, so load balancers do the work
- Firestore writes are simple insert operations, which scale efficiently
- The UI does not repeatedly query Firestore, reducing read costs and contention

If the system later required:
- Live dashboards
- Record browsing
- Temperature history
- Multiple clients consuming the same data

…I could easily pivot to Option 2, where Firestore becomes the real-time data source.

The current architecture is optimal because it keeps **latency low** and **cost minimal** while **meeting requirements**.

## Future Improvements

Some enhancements that could evolve the application further:
- City + Country search field
  - Allow users to optionally enter a country for more precise geocoding (e.g., Paris, France vs Paris, Texas)
- Saved / Favourite Cities
  - Let users bookmark locations and fetch their temperatures instantly without retyping
- Autocomplete Location Suggestions
  - Provide type-ahead suggestions using a geolocation API to avoid spelling errors and improve accuracy
- Historical and Forecasted Weather Data
  - Extend from current temperature to hourly/daily forecasts or historical climate patterns.

## Conclusion

I intentionally implemented **Option 1**:
- Fastest
- Simplest
- Cheapest at scale
- Best suited to this single-screen interaction flow

Although this app returns the temperature directly rather than querying it from Firestore, Firestore remains valuable for secondary features such as storing lookup history, favourite cities, analytics, or offline fallback logic.

This design means we can evolve the application to use Firestore where it makes sense (e.g., cached reads, trend graphs, user favourites), while still returning fresh results directly from the Cloud Function when live data matters.

## How to Run the Project

### Backend (Firebase Cloud Function)
Requirements:
- Node.js 18+
- Firebase CLI installed
  - ``` npm install -g firebase-tools ```

Setup & Install Dependencies:
```
cd functions
npm install
```

Local Emulator run which allows testing the function locally:
```firebase emulators:start```

Deploy to Cloud
```
firebase deploy --only functions
```

### Frontend (React Native — Expo)
Requirements:
- Node 18+
- Expo CLI
  - ``` npm install -g expo-cli ```

Install dependencies:
```
cd dequel-temp-app
npm install
```

Start the app:
```
npx expo start
```

You can:
- Press i to run on iOS simulator
- Press a for Android
- Scan the QR code on device to use Expo Go

### Optional: Connect Backend URL

The app already points to the deployed Cloud Function:
```https://us-central1-sequel-temp-app.cloudfunctions.net/getCityTemperature```


If you deploy under a different Firebase project, replace the URL inside the fetch call.

Summary of Workflow:
1. User enters a city -> app calls Cloud Function
2. Function fetches live weather -> stores result -> returns data
3. Frontend displays formatted temperature + unit switching

