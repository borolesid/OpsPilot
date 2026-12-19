OpsPilot --- Intelligent IT Operations & Incident Response Platform
OpsPilot is a full-stack MERN web application for monitoring
websites and APIs, detecting service failures, managing incidents, and
helping engineers investigate and resolve operational issues.

It periodically checks registered endpoints, records response times and
availability, creates incidents after repeated failures, detects service
recovery, and provides incident analysis through the Google Gemini API
when configured. If Gemini is unavailable or no API key is provided, the
application uses clearly labelled rule-based fallback suggestions.
Table of Contents
- Key Features
- Technology Stack
- Application Architecture
- Project Structure
- Prerequisites
- Installation and Setup
- Environment Variables
- Demo Workflow
- Security
- Testing and Verification
- Code0 Development Activities
- Screenshots
- Future Improvements
Key Features
1. System Health Monitoring
- Register, edit, enable, disable, and monitor website or API
  endpoints.
- Run scheduled health checks using node-cron and perform manual
  checks.
- Record HTTP status codes, response latency, and check history.
- Display service health as Online, Degraded, or Offline.
2. Automatic Incident Detection
- Create incidents when a service reaches its configured
  consecutive-failure threshold.
- Assign severity based on configured rules and service criticality.
- Avoid creating duplicate active incidents for the same ongoing
  outage.
- Track repeated occurrences and detect service recovery.
3. AI-Assisted Incident Analysis
- Submit incident error details and available health-check information
  for analysis.
- Use the Google Gemini API when a valid API key is configured.
- Display clearly labelled rule-based suggestions when Gemini is
  unavailable.
- Present possible causes, troubleshooting steps, and recommended
  solutions.
- Show related historical incidents and relevant Knowledge Base
  articles where available.
4. Incident Management
- View incident details, severity, status, affected service, and
  failure information.
- Assign incidents to engineers.
- Manage incident status through Open, In Progress, Resolved, and
  Closed.
- Update priority, add investigation notes, and record resolution
  details.
- Review incident activity history.
5. Notifications
- Display in-app notifications for relevant incident and service
  events.
- Show unread notification counts.
- Support notification read-state updates.
- Notify users about events such as incident creation, assignment, and
  service recovery.
6. Analytics and Reporting
- Display service and incident metrics based on application data.
- Track availability, response time, and mean time to resolution
  (MTTR).
- Visualize incident and monitoring trends across supported time
  ranges.
- Use interactive charts to help administrators understand operational
  reliability.
Technology Stack
  Layer                    Technologies
  Frontend                 React, Vite, JavaScript, HTML, CSS
Backend                  Node.js, Express.js
Database                 MongoDB Atlas, Mongoose
API communication        REST APIs, Axios
Authentication           JSON Web Tokens (JWT), bcrypt
Monitoring scheduler     node-cron
Data visualization       Recharts
AI integration           Google Gemini API with rule-based fallback
Development assistance   Code0 VS Code Extension
Application Architecture
OpsPilot follows a client-server architecture:
                  OpsPilot Web Application
                           |
                 React + Vite Frontend
                           |
                    Axios / REST API
                           |
                 Node.js + Express Server
                           |
       +-------------------+-------------------+
       |                   |                   |
  Controllers           Middleware          Services
       |                   |                   |
       +-------------------+-------------------+
                           |
                    Mongoose Models
                           |
                     MongoDB Atlas

       Background Monitoring: node-cron
       Incident Analysis: Gemini API / Rule-based fallback
The React frontend communicates with the Express backend through REST
APIs. The backend validates requests, applies authentication and
authorization where required, processes application logic, and reads or
writes data through Mongoose models. A scheduled monitoring job checks
enabled services and records their health results.
Project Structure
The main project folders are organized as follows:
OpsPilot/
├── client/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── context/
│   │   └── services/
│   ├── .env.example
│   └── package.json
│
├── server/
│   ├── src/
│   │   ├── controllers/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── middleware/
│   │   ├── services/
│   │   ├── utils/
│   │   └── seed/
│   ├── .env.example
│   └── package.json
│
├── .gitignore
└── README.md
The structure above highlights the main application areas. Individual
files and folders may vary as the project evolves.
Prerequisites
Install or prepare the following before running the application:
- Node.js: Version 18 or later (developed and tested with Node.js
  v24.14.1).
- npm: Installed with Node.js.
- MongoDB: MongoDB Atlas cluster or a local MongoDB instance.
- Google Gemini API key: Optional. Without it, the application can
  use its rule-based fallback mode.
- Git: Recommended for version control.
Installation and Setup
1. Clone the repository
git clone <YOUR_PUBLIC_GITHUB_REPOSITORY_URL>
cd OpsPilot
Replace the placeholder with the URL of your published repository.
2. Configure the backend
Open a terminal in the project root and run:
cd server
npm install
copy .env.example .env
Open server/.env and configure the required values. See Environment
Variables.
3. Configure the frontend
Open a second terminal from the project root and run:
cd client
npm install
copy .env.example .env
The example frontend configuration uses the local backend API address.
Change it only if your backend runs at a different address.
4. Optional: Seed initial accounts and Knowledge Base articles
Configure these values in server/.env before running the seed command:
- SEED_ADMIN_EMAIL
- SEED_ADMIN_PASSWORD
- SEED_ENGINEER_PASSWORD
Then, from the server directory, run:
npm run seed
The seed script requires explicit seed credentials. It does not provide
default passwords. Existing users are skipped rather than recreated or
having their passwords overwritten. The script also adds starter
Knowledge Base articles when they do not already exist.

The starter engineer email addresses are:
- ravi.engineer@opspilot.local
- ananya.engineer@opspilot.local
Both use the engineer password configured through
SEED_ENGINEER_PASSWORD. Set strong credentials privately in your local
environment; do not publish them.

The seed script does not create fake live incidents or fake analytics
metrics.
5. Start the backend
From the server directory:
npm run dev
By default, the backend runs at:
http://localhost:5000
6. Start the frontend
From the client directory in the second terminal:
npm run dev
Open the frontend address shown by Vite. The default local address is:
http://localhost:5173
Keep both development terminals running while using the application.
Environment Variables
Backend (server/.env)
  Variable                            Purpose
  PORT                              Backend server port (commonly
5000)

  NODE_ENV                          Runtime environment, such as
development or production

  SERVER_BASE_URL                   Base URL of the backend

  MONGODB_URI                       MongoDB connection string

  JWT_SECRET                        Private secret used to sign
authentication tokens

  JWT_EXPIRES_IN                    JWT expiration duration

  CLIENT_URL                        Frontend origin allowed by CORS

  GEMINI_API_KEY                    Optional Gemini API key

  GEMINI_MODEL                      Gemini model configured for
analysis

  MONITOR_CRON                      Monitoring scheduler expression

  DEFAULT_FAILURE_THRESHOLD         Default number of failures before
incident creation

  SEED_ADMIN_EMAIL                  Admin email used by the optional
seed script

  SEED_ADMIN_PASSWORD               Admin password used by the optional
seed script
SEED_ENGINEER_PASSWORD            Password used for seeded engineer
accounts
Use the supplied server/.env.example as the starting point. Set actual
values in your local server/.env file. Use a long, unique JWT secret
and valid MongoDB credentials.
Frontend (client/.env)
  Variable                            Purpose
  VITE_API_URL                      Backend API base URL; local
example:
http://localhost:5000/api
Do not commit .env files, database credentials, JWT secrets, or API
keys. Only the example environment files with placeholders should be
included in the repository.
Demo Workflow (Development Only)
OpsPilot includes a development/testing endpoint:
http://localhost:5000/api/demo-target
This endpoint is intended for local demonstration and is disabled in
production.

If the development dashboard provides the demo target simulator, the
workflow can be used to demonstrate a service outage and recovery:
1. Sign in with an administrator account.
2. Register or open the development demo service using the demo
   endpoint.
3. Confirm that the service initially responds successfully.
4. Use the development simulator to switch the demo target to an
   unavailable response (HTTP 503), if that control is available in
   your current build.
5. Run health checks or wait for the configured monitoring schedule.
6. Confirm that repeated failures trigger an incident according to the
   configured threshold.
7. Restore the demo target to its healthy response.
8. Run another health check and confirm that service recovery is
   recorded on the incident.
The exact detection timing depends on the service's check interval and
failure threshold. Do not use the development demo endpoint as a
production monitoring target.
Security
Security-related implementation includes:
- Seed accounts require explicitly configured credentials; no default
  seed passwords are provided.
- Environment example files contain placeholders rather than real
  secrets.
- .env files and dependency folders are excluded from version
  control through .gitignore.
- Service URLs are validated before being saved and before monitoring
  checks.
- DNS-resolved private and special-use IP addresses are blocked to
  reduce server-side request forgery (SSRF) risk.
- Monitoring connections use validated addresses, and redirect
  destinations are checked before being followed.
- The existing local demo endpoint is allowed only in development
  under its specific exception.
- Authentication and role-based access controls protect application
  routes and operations.
These measures reduce risk but do not make the application
production-hardened. A production deployment should receive additional
security review, infrastructure configuration, and testing.
Testing and Verification
The following workflows have been manually exercised during development:
- Backend starts and connects to MongoDB.
- Frontend loads and an administrator can sign in.
- Development demo endpoint returns a response.
- A private loopback service URL is rejected by URL validation.
- The demo service displays monitoring status, HTTP response
  information, latency, and check history.
- Repeated service failures create incidents, and service recovery is
  recorded.
- Incident analysis returns troubleshooting suggestions.
- Investigation notes can be added to an incident.
- An incident can be assigned to an engineer.
JavaScript syntax checks were also run on the files changed during the
security remediation.

Testing note: These checks do not replace a complete automated test
suite. DNS edge cases, redirect attack scenarios, all role permissions,
production deployment behavior, and every API error path should be
tested further before production use.

To create a production frontend build:
cd client
npm run build
Code0 Development Activities
The Code0 VS Code Extension was used as an AI development assistant
during the project. The following activities describe work actually
carried out with the extension.
Activity 1 --- Application Architecture Analysis
Objective: Understand the existing application structure and how its
main components communicate.

How Code0 helped: - Inspected the React/Vite frontend and Express
backend. - Traced API communication, authentication, database models,
routes, and controllers. - Explained the scheduled monitoring workflow
and the main application modules.

Outcome: Gained a clearer understanding of the project architecture
and the relationship between frontend, backend, database, and monitoring
components. This activity was analysis-only and did not modify project
files.
Activity 2 --- Security and Bug Audit
Objective: Identify potential security weaknesses and implementation
issues.

How Code0 helped: - Reviewed seed account configuration and
environment examples. - Examined service URL validation and monitoring
behavior for SSRF risks. - Flagged additional concerns involving request
rate limiting, input validation, incident lifecycle handling, and
monitoring reliability.

Outcome: Produced a prioritized list of security and code-quality
findings to guide remediation.
Activity 3 --- Security Remediation
Objective: Address selected security findings without changing the
application's main modules or API contracts.

How Code0 helped: - Removed default credential fallbacks from the
seed script and required explicit seed credentials. - Replaced
credential-like example values with safe placeholders. - Added service
URL and DNS validation, private/special-use address blocking, validated
monitoring connections, and redirect destination checks. - Updated setup
documentation.

Outcome: Implemented the selected security changes and passed the
declared JavaScript syntax checks. Backend startup, database
connectivity, local demo endpoint behavior, private URL rejection, and
the existing administrator login were subsequently checked manually. A
full automated SSRF and redirect test suite was not run.
Screenshots
Add genuine screenshots of your running application to this section
before publishing the repository.

Suggested screenshots:
1. Login page
2. Main dashboard and analytics
3. Services monitoring page
4. Incident list
5. Incident details and AI-assisted analysis
6. Notifications or Knowledge Base page
You can create a screenshots/ folder in the repository and embed
images using relative paths, for example:
![OpsPilot Dashboard](screenshots/dashboard.png)
Only add screenshots that you have actually captured from the
application. Avoid including credentials, API keys, personal data, or
private connection details.
Future Improvements
- Add automated unit and integration tests for backend services and
  API routes.
- Expand DNS, redirect, and SSRF security test coverage.
- Add more detailed monitoring and incident trend reports.
- Improve deployment configuration, logging, and operational
  observability.
- Add further validation and usability improvements based on testing.
Project Status
OpsPilot is an academic full-stack application project developed to
demonstrate MERN application development, service monitoring, incident
management, AI-assisted troubleshooting, and the use of an AI coding
assistant.

It is a development project and should not be treated as a
production-ready monitoring or incident-response platform without
further testing and security review.