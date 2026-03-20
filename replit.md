# FitTrack Health & Fitness Dashboard

A sleek, interactive health and fitness dashboard built with Node.js/Express and vanilla JavaScript + Chart.js.

## Features

- **Overview Dashboard** — KPI cards for weight, BMI, calories, workouts, steps, and resting heart rate. Auto-updating charts and goal progress bars.
- **Log Entry** — Forms to log body stats, nutrition, and workouts. Recent entries list with delete functionality.
- **Body Stats** — Charts for weight, body fat %, resting heart rate, sleep duration, and water intake over time.
- **Nutrition** — Calorie trend, protein intake, carbs vs fats bar chart, and average macro doughnut chart.
- **Workouts** — Weekly frequency bar chart, workout type distribution, duration and calories burned per session, and a sortable workout log table.
- **Goals** — Set targets for weight, body fat, calories, protein, steps, workouts per week, water, sleep, and resting HR. Goals appear as progress bars in the Overview.

## Tech Stack

- **Backend:** Node.js + Express (serves static files on port 5000)
- **Frontend:** Vanilla HTML/CSS/JS
- **Charts:** Chart.js v4.4
- **Data storage:** Browser localStorage (no database required)

## Project Structure

```
index.js           — Express server
public/
  index.html       — Main dashboard HTML
  style.css        — All styles (navy blue + white color scheme)
  app.js           — All dashboard logic, chart rendering, data management
  favicon.svg      — App icon
```

## Running

```
node index.js
```

Runs on port 5000.
