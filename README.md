# CloudOps

A MERN Stack based Cloud Incident Management Platform.

## Project Status

Initial development setup.

## Technologies

- MongoDB
- Express.js
- React.js
- Node.js

## Local Development

Install dependencies from the repository root:

```sh
npm install
npm --prefix client install
npm --prefix server install
```

Start each application in a separate terminal:

```sh
npm run start:server
npm run start:client
```

The API runs at `http://localhost:5000` and the Vite app at
`http://localhost:5173`. The server health check is available at
`http://localhost:5000/api/health`.

Use `server/.env.example` and `client/.env.example` as references when
overriding local defaults. Do not commit `.env` files.