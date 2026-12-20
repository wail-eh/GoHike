# GoHike

A hiking web app developed for the Web Technologies course at the VUB (2026-2027).
Users can discover hikes, create hiking guides with a route on a map, review guides and follow other hikers.

Group: Waïl El Haddadi, Youness Kichaout, Pascalis Felahidis

## Technologies used

- Node.js and Express
- TypeScript
- EJS
- HTML, CSS and JavaScript
- PostgreSQL
- Leaflet (using OpenStreetMap)
- OpenRouteService (hiking routes) and Open-Meteo (weather)

## Requirements

- [Node.js](https://nodejs.org) (version 20 or newer) with npm
- [PostgreSQL](https://www.postgresql.org/download/)
- A free OpenRouteService API key: make an account on https://openrouteservice.org and copy your key from the dashboard

## Installation

### 1. Install the dependencies

In the project folder, run:

```
npm install
```

### 2. Create the database

Open a terminal with `psql` (or use pgAdmin) and create the database:

```
psql -U postgres
CREATE DATABASE gohike;
\c gohike
\i database/schema.sql
```

On Windows, use forward slashes in the path, for example `\i 'C:/path/to/GoHike/database/schema.sql'`.

### 3. Create the .env file

Copy `.env.example` to a new file called `.env` in the project folder and fill in the values:

```
DBHOST=localhost
DBPORT=5432
DBNAME=gohike
DBUSER=postgres
DBPASSWORD=your PostgreSQL password
SESSION_SECRET=a long random string
ORS_API_KEY=your OpenRouteService key
```

You can generate a session secret with:

```
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 4. Build and start the app

```
npm run build
npm start
```

Then open http://localhost:5555 in your browser.

## Using the app

1. Register an account and log in.
2. Create a guide: choose points on the map or upload a GPX file for the route.
3. Search guides on the Guides page, write reviews and follow other users.
4. The public API and its documentation are at http://localhost:5555/api.

## Credits

The initial application structure is adapted from one of the lab sessions of the course.
Map data © OpenStreetMap contributors. Routes by OpenRouteService. Weather data by Open-Meteo.