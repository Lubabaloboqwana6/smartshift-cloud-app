# SmartShifts

SmartShifts is a cloud-focused shift management application built to help manage operational workflows such as firefighter duty tracking, overtime approvals, shift reporting, and HR exports.

The project started as a frontend-only React application using browser-based persistence (`localStorage`) and is being progressively redesigned into a production-style AWS serverless application as part of my AWS Solutions Architect Associate learning journey.

The goal of the project is to combine frontend development, cloud architecture, and real-world operational workflows into a practical portfolio project.

---

# Current Project Status

## Current Implementation

* React frontend application
* Mock/local persistence using `localStorage`
* Role-based dashboards
* Prototype authentication
* Reporting and CSV export functionality

## Planned AWS Migration

* Amazon S3 + CloudFront frontend hosting
* Amazon Cognito authentication
* API Gateway + AWS Lambda backend APIs
* Amazon DynamoDB persistence
* CloudWatch monitoring and logging

---

# Features

## Shift Leads

* Roster management
* Duty ON/OFF per firefighter
* Weekly/monthly duty history
* Shift notes
* Overtime request submission

## Chief

* Review firefighter duty sessions
* Approve/reject overtime requests
* Team-wide operational reporting

## HR

* Approved reporting dashboard
* Shift-based filtering
* CSV export functionality

## Prototype Authentication

* Persona-based login
* Role-based routing
* Browser-only session persistence

---

# Tech Stack

| Layer      | Technology     |
| ---------- | -------------- |
| Frontend   | React 19       |
| Build Tool | Vite 8         |
| Routing    | React Router 7 |
| Styling    | Tailwind CSS 4 |
| Linting    | ESLint 9       |

---

# Planned AWS Architecture

The current version of SmartShifts uses local browser persistence for learning and prototyping purposes.

The long-term goal is to evolve the application into a scalable AWS serverless architecture.

## Planned Architecture Flow

User → CloudFront → S3 (React Frontend)

User → Cognito (Authentication)

Frontend → API Gateway → Lambda → DynamoDB

## Planned AWS Services

| AWS Service        | Purpose                             |
| ------------------ | ----------------------------------- |
| Amazon S3          | Host the React frontend             |
| Amazon CloudFront  | CDN delivery and HTTPS              |
| Amazon Cognito     | Authentication and user management  |
| Amazon API Gateway | API entry point                     |
| AWS Lambda         | Backend business logic              |
| Amazon DynamoDB    | Shift and overtime data persistence |
| Amazon CloudWatch  | Monitoring and logging              |

## Planned Architecture Diagram

Add your architecture image here:

```md
![SmartShift AWS Architecture](./architecture/smartshift-aws-architecture.png)
```

---

# Getting Started

## Prerequisites

* Node.js 18+
* npm

## Installation

```bash
git clone https://github.com/Lubabaloboqwana6/smartshift-cloud-app.git

cd SmartShifts

npm install

npm run dev
```

Open the URL Vite provides (usually `http://localhost:5173`).

---

# Available Scripts

| Command           | Description                      |
| ----------------- | -------------------------------- |
| `npm run dev`     | Start development server         |
| `npm run build`   | Create production build          |
| `npm run preview` | Preview production build locally |
| `npm run lint`    | Run ESLint                       |

---

# Authentication (Prototype)

The current implementation uses prototype/mock authentication for learning and frontend development purposes.

Users select a persona:

* Shift A–D
* Chief
* HR

Session data is stored in `localStorage` under:

```text
smartshifts_auth
```

Future versions will replace this with Amazon Cognito authentication and JWT-based authorization.

---

# Features By Role

## Shift Dashboard (`/shift`)

* Duty ON/OFF tracking
* Firefighter duty sessions
* Weekly/monthly filtering
* Shift notes
* Overtime requests

## Chief Dashboard (`/chief`)

* Duty oversight
* Overtime approval/rejection
* Team-level operational reporting

## HR Dashboard (`/hr`)

* Approved reporting
* Shift filtering
* CSV export

---

# Data Model (Current Local Persistence)

All current data is browser-local and intended for learning/demo purposes.

Mock data and seeds are located in:

```text
src/data/mockData.js
```

## Local Storage Keys

| Area               | Storage Key                            |
| ------------------ | -------------------------------------- |
| Auth Session       | `smartshifts_auth`                     |
| Firefighter Roster | `smartshifts_firefighters`             |
| Duty History       | `smartshifts_firefighter_duty_history` |
| Team Duty Records  | `smartshifts_duty_records`             |
| Overtime           | `smartshifts_overtime`                 |
| Leave Applications | `smartshifts_leave_applications`       |
| Shift Notes        | `smartshifts_shift_notes`              |

---

# Project Structure

```text
src/
  App.jsx
  main.jsx
  context/
  components/
  pages/
  services/
  data/
  utils/
```

---

# Learning Goals

This project is helping me learn:

* Cloud architecture fundamentals
* AWS serverless application design
* Frontend/backend separation
* Authentication and authorization flows
* API-driven development
* Real-world operational workflow design
* Deployment and cloud infrastructure concepts

---

# Future Improvements

* AWS Cognito authentication
* API Gateway + Lambda backend
* DynamoDB integration
* CloudWatch monitoring
* CI/CD pipeline
* Infrastructure as Code (AWS CDK or Terraform)
* Mobile responsiveness improvements
* Real-time notifications
* Role-based access control

---

# GitHub Notes

Before pushing:

* Ensure `.gitignore` excludes:

  * `node_modules/`
  * `dist/`
  * `.env`
* Never upload AWS credentials or secrets
* Add a LICENSE file if open-sourcing

---

# Contributing

This is a personal learning and portfolio project. Suggestions, issues, and improvements are welcome.

---

# License

No license file is included yet. Add one (such as MIT) if you plan to allow reuse or contributions.
