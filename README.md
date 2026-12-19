# OpsPilot – Intelligent IT Operations & Incident Response Platform

OpsPilot is a full-stack IT Operations and Incident Response Management web application built using the MERN stack. It helps organizations monitor their websites and API endpoints, automatically detect service failures, manage incidents, analyze technical issues using AI, and track system health through an analytics dashboard.

## Table of Contents

- [Project Overview](#project-overview)
- [Key Features](#key-features)
- [Technology Stack](#technology-stack)
- [User Roles](#user-roles)
- [How It Works](#how-it-works)
- [Application Screenshots](#application-screenshots)
- [Project Architecture](#project-architecture)
- [Installation and Setup](#installation-and-setup)
- [Environment Configuration](#environment-configuration)
- [Security Features](#security-features)
- [Real-World Use Case](#real-world-use-case)
- [Future Enhancements](#future-enhancements)
- [AI Development Experience](#ai-development-experience)
- [Code0 Activities](#code0-activities)

---

## Project Overview

IT teams need to continuously monitor their applications and respond quickly when services become unavailable.

OpsPilot provides a centralized platform to simplify this process.

It monitors registered service endpoints, records their health-check results, identifies repeated failures, creates incidents automatically, and helps engineers investigate and resolve issues.

The platform also provides AI-assisted incident analysis and analytics to help teams understand system performance.

**Project Type:** Full-Stack Web Application  
**Project Name:** OpsPilot  
**Domain:** IT Operations and Incident Management  
**Architecture:** MERN Stack  

## Key Features

### 1. System Health Monitoring

- Register websites and API endpoints for monitoring.
- Perform automated health checks.
- Track service availability and response time.
- Display Online, Offline, and Degraded service statuses.
- View service monitoring history.
- Enable or pause scheduled monitoring.
- Perform manual health checks.

### 2. Automatic Incident Detection

- Detect repeated service failures.
- Automatically generate incidents based on configured failure thresholds.
- Assign incident severity: Critical, High, Medium, and Low.
- Prevent duplicate active incidents for the same failure.
- Detect service recovery.
- Update incident information when appropriate.

### 3. AI-Powered Incident Analysis

- Analyze incidents using the Gemini API when configured.
- Identify possible causes of technical failures.
- Generate troubleshooting steps.
- Suggest possible solutions.
- Provide fallback analysis when AI assistance is unavailable.

### 4. Incident Management

- View and manage generated incidents.
- Assign incidents to engineers.
- Track incident status.
- Add investigation notes.
- Record resolution details.
- Maintain incident history.

**Incident statuses:**
- Open
- In Progress
- Resolved
- Closed

### 5. Notification Management

- Receive notifications about incident creation.
- Get incident assignment notifications.
- Receive critical incident alerts.
- Get service recovery notifications.
- Mark individual notifications as read.
- Mark all notifications as read.

### 6. Analytics and Reporting

- View total registered services.
- Track active and resolved incidents.
- Monitor service availability.
- Analyze response-time information.
- View incident trends.
- Identify frequently failing services.
- Track Mean Time to Resolution (MTTR).

## Technology Stack

| Technology | Purpose |
|---|---|
| React.js | Frontend user interface |
| Vite | Frontend development and build tool |
| Node.js | Backend runtime |
| Express.js | REST API development |
| MongoDB Atlas | Cloud database |
| Mongoose | MongoDB object modeling |
| JavaScript | Application logic |
| Axios | API communication |
| Recharts | Analytics and data visualization |
| JWT | Authentication |
| bcrypt | Password hashing |
| node-cron | Scheduled monitoring tasks |
| Gemini API | AI-powered incident analysis |
| CSS | Responsive user interface |

## User Roles

OpsPilot supports two user roles:

### Admin

- Access the main dashboard.
- Register, edit, and delete monitored services.
- Manage monitoring settings.
- View and manage incidents.
- Assign incidents to engineers.
- Access analytics and reports.
- Manage application users.

### Engineer

- View assigned incidents.
- Investigate technical issues.
- Use AI-assisted incident analysis.
- Add investigation notes.
- Update incident status.
- Record resolution details.

## How It Works

The application follows an automated incident management workflow.

1. The Admin registers a website or API endpoint.
2. OpsPilot performs scheduled health checks.
3. The monitoring system records response time and service status.
4. Repeated failures trigger automatic incident creation.
5. The Admin assigns the incident to an Engineer.
6. The Engineer uses AI-assisted analysis to investigate the issue.
7. The Engineer applies a solution and records the resolution.
8. OpsPilot detects service recovery through subsequent health checks.
9. The incident can be resolved and closed.
10. Analytics provide an overview of service performance and incident history.

## Application Screenshots

The following screenshots demonstrate the main modules of OpsPilot.

### 1. Dashboard

Displays system health, service statistics, incident summaries, and analytics.

![OpsPilot Dashboard](screenshots/dashboard.png)

### 2. System Health Monitoring

Displays registered services, monitoring statuses, uptime, response time, and available actions.

![Services Monitoring](screenshots/services.png)

### 3. Incident Management

Displays incidents with their severity, status, and assigned engineers.

![Incident Management](screenshots/incidents.png)

### 4. Incident Details and AI Analysis

Displays incident information, possible causes, troubleshooting steps, recommendations, and resolution details.

![Incident Details](screenshots/incident-details.png)

### 5. Notifications

Displays incident-related notifications and their read/unread status.

![Notifications](screenshots/notifications.png)

## Project Architecture

OpsPilot follows a client-server architecture.

### Frontend

The React application provides the user interface and communicates with the backend through REST APIs using Axios.

### Backend

The Express.js server handles authentication, authorization, service monitoring, incident management, notifications, and analytics.

### Database

MongoDB stores application data, including users, registered services, health-check records, incidents, and notifications.

### AI Integration

The backend integrates with the Gemini API for AI-assisted incident analysis when configured.

### Architecture Flow

```text
                 USER
                   |
                   v
          REACT FRONTEND
             (Vite)
                   |
                   v
          AXIOS / REST APIs
                   |
                   v
          EXPRESS.JS SERVER
                   |
          +--------+--------+
          |        |        |
          v        v        v
      MongoDB   Monitoring  Gemini API
      Atlas     Scheduler   (AI Analysis)
          |        |
          v        v
       Application Incident
          Data    Detection
                   |
                   v
            Notifications
                   |
                   v
             React Dashboard
```

## Installation and Setup

Follow these steps to run OpsPilot locally.

### Prerequisites

Install the following:

- Node.js and npm
- MongoDB Atlas account
- Git
- Code editor (VS Code recommended)

### 1. Clone the Repository

```bash
git clone https://github.com/borolesid/OpsPilot.git
```

Navigate to the project directory:

```bash
cd OpsPilot
```

### 2. Configure the Backend

Navigate to the server folder:

```bash
cd server
```

Install dependencies:

```bash
npm install
```

Create your local environment file using the provided example:

**Windows PowerShell:**

```powershell
Copy-Item .env.example .env
```

Configure the required environment variables in `server/.env`.

### 3. Configure the Frontend

Open another terminal and navigate to the client folder:

```bash
cd OpsPilot/client
```

Install dependencies:

```bash
npm install
```

Create the frontend environment file:

```powershell
Copy-Item .env.example .env
```

Configure the frontend environment variables according to `client/.env.example`.

### 4. Start the Backend

From the server directory, run:

```bash
npm run dev
```

The backend connects to MongoDB and starts the API server.

### 5. Start the Frontend

From the client directory, run:

```bash
npm run dev
```

Open the local frontend URL displayed in the terminal, normally:

```text
http://localhost:5173
```

**Note:** Configure your MongoDB connection, authentication secrets, and other required settings before starting the application. Never upload actual `.env` files or API keys to GitHub.

## Environment Configuration

The project includes example environment files:

- `server/.env.example`
- `client/.env.example`

Use these files to identify the required configuration variables.

Typical configuration categories include:

- MongoDB connection URI
- Backend port
- JWT authentication secret
- Gemini API key, if AI analysis is enabled
- Frontend backend API URL

Use your own credentials and configuration values. Do not commit real credentials or secrets.

## Security Features

OpsPilot includes security measures such as:

- JWT-based authentication.
- Password hashing using bcrypt.
- Role-based access control.
- Protected backend routes.
- Input validation.
- Server-side URL validation for service monitoring.
- Protection against requests to private and restricted IP addresses.
- Environment-based configuration for sensitive values.

## Real-World Use Case

Consider an organization operating an e-commerce platform.

Its payment API becomes unavailable and starts returning server errors.

Using OpsPilot:

1. The monitoring system detects repeated failures.
2. An incident is automatically generated.
3. The Admin assigns the incident to an Engineer.
4. The Engineer reviews the AI-assisted troubleshooting suggestions.
5. The Engineer investigates and fixes the issue.
6. The monitoring system detects that the service is responding normally again.
7. The Engineer records the resolution and closes the incident.
8. The management team reviews the incident and availability analytics.

This helps IT teams monitor services, coordinate incident response, and track system reliability from one platform.

**Note:** OpsPilot assists with monitoring, analysis, and incident coordination. It does not automatically repair the monitored external services.

## Future Enhancements

Possible improvements for future versions include:

- Email and SMS alert integration.
- Advanced monitoring reports.
- More detailed service dependency mapping.
- Customizable analytics and reporting.
- Integration with external ticketing platforms.
- Containerized deployment using Docker.
- Production deployment with cloud hosting.

---

## AI Development Experience

AI tools were used as development assistants throughout the development of OpsPilot.

- Used AI assistance to plan the application architecture and organize frontend and backend modules.
- Used AI assistance to develop and review React components, Express APIs, MongoDB models, and application workflows.
- Used AI assistance to understand and debug frontend, backend, API, and database issues.
- Used AI assistance to review security concerns and improve application reliability.
- Used AI assistance to prepare project documentation and explain technical concepts.

AI tools helped speed up development and problem-solving. The generated suggestions were reviewed, integrated, and tested during development.

## Code0 Activities

The Code0 VS Code extension was used during development to review the application, identify potential issues, and improve code quality.

### Activity 1: Application Architecture Analysis
- Reviewed the project structure and overall MERN architecture.
- Analyzed frontend components, backend routes, controllers, models, and middleware.
- Reviewed authentication, authorization, and application workflows.

### Activity 2: Security and Code Review
- Used Code0 to identify potential security vulnerabilities and logic issues.
- Reviewed environment configuration and seed administrator credentials.
- Examined service monitoring, URL validation, incident management, and error-handling logic.

### Activity 3: Security Improvements
- Improved seed administrator configuration to avoid default credentials.
- Updated environment example files with safe placeholder values.
- Strengthened service URL validation to prevent requests to private or restricted IP addresses.
- Added safeguards for redirect handling and public IP validation.
- Performed JavaScript syntax checks and tested important application behavior after the changes.

## Repository

**GitHub:** https://github.com/borolesid/OpsPilot

## Project Status

OpsPilot is a developed full-stack project with service monitoring, automatic incident management, AI-assisted analysis, notifications, and analytics functionality.

Further improvements and deployment can be added in future versions.

---

**Developed as a Full-Stack IT Operations and Incident Response Management Project.**
