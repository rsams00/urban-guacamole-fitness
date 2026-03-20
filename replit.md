# FitTrack Health & Fitness Dashboard

A sleek, interactive health and fitness dashboard with multi-step onboarding, chart period filters, and daily email summaries.

## Features

### Onboarding (6 animated steps)
1. Welcome screen with feature overview
2. Name entry (required) with live greeting preview
3. Email + daily summary opt-in toggle
4. Profile picture upload + bio (optional, skippable)
5. Health basics: height, age, weight, sex, activity level (optional, skippable)
6. Completion screen with confetti animation + checklist

### Overview Dashboard
- 6 KPI cards: Weight, BMI, Avg Calories, Workouts, Steps, Resting HR
- Daily goal progress bars (steps, calories, protein, water, workouts)
- 6 charts with D/M/Q/Y period filters

### Chart Period Filters
Every chart has Daily (D), Monthly (M), Quarterly (Q), Yearly (Y) toggle buttons.
Data is aggregated (averaged or summed) per period.

### Data Sections
- **Log Entry** — Body stats, nutrition, workouts forms + recent entries list
- **Body Stats** — Weight, body fat, HR, sleep, water charts
- **Nutrition** — Calorie trend, protein, carbs vs fats, macro doughnut
- **Workouts** — Frequency, type distribution, duration, calories burned, log table
- **Goals** — Set targets for all KPIs
- **Profile** — Edit profile, photo upload, email preferences

### Email Summary
- Sends personalized HTML email with today's stats and goal progress
- Triggered manually or (planned) automated at end of day
- Requires SMTP environment variables (see setup below)

## Email Setup

Set these environment variables in Replit Secrets:
- `SMTP_USER` — Gmail address (e.g. you@gmail.com)
- `SMTP_PASS` — Gmail App Password (not regular password)
- `SMTP_HOST` — defaults to `smtp.gmail.com`
- `SMTP_PORT` — defaults to `587`
- `SMTP_FROM` — optional sender name/email

For Gmail: Enable 2FA → Google Account → Security → App Passwords → generate one.

## Tech Stack
- **Backend:** Node.js + Express (port 5000)
- **Frontend:** Vanilla HTML/CSS/JS
- **Charts:** Chart.js v4.4
- **Email:** Nodemailer
- **Storage:** Browser localStorage

## File Structure
```
index.js              — Express server + email API endpoint
public/
  index.html          — Full dashboard + onboarding overlay
  style.css           — All styles
  app.js              — Dashboard logic, charts, onboarding, email
  favicon.svg         — App icon
```
