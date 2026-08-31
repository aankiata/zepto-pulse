# Zepto Pulse — local setup

## Requirements
- Node.js 18+ (check with `node -v`)

## Run it
```bash
npm install
npm run dev
```
Then open the URL it prints (usually http://localhost:5173).

## Build for production
```bash
npm run build
npm run preview
```

## Notes
- Everything (synthetic data, forecasting, risk scoring, replenishment optimization) runs
  client-side in the browser — no backend or database needed.
- Main app logic lives in `src/App.jsx`.
