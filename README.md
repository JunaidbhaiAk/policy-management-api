# Policy Management API

A Node.js and MongoDB API that imports policy data from an XLSX or CSV file, searches it, groups it by user, and saves messages at a chosen time. A parent process restarts the API when its CPU usage stays high.

The code is TypeScript and compiles to JavaScript in `dist/`.

## Start and stop

You need Docker. Nothing else has to be installed or configured.

```bash
docker compose up --build
```

The API runs at `http://localhost:3000`. Port 3000 must be free.

```bash
docker compose down      # stop, keep the data
docker compose down -v   # stop and delete the data
```

## Import the APIs into Apidog or Postman

[`openapi.json`](openapi.json) describes every endpoint in OpenAPI 3.0 format: parameters, request and response schemas, sample bodies and error responses.

- **Apidog:** open a project, go to **Project Settings > Import Data** and select the file. Turn on **Import Servers as Environments** to get the `http://localhost:3000` address.
- **Postman:** click **Import** and select the file.

After the import:

- For the upload request, choose your own data sheet in the `file` field.
- For a scheduled message, change `day` and `time`. The sample date is far in the future.
- Do not include `/debug/cpu` when you run all requests together. The other requests wait or fail for about 30 seconds.

## APIs

You can also call the APIs with `curl`. The commands below are for bash. On Windows, run them in Git Bash.

### Health check

```bash
curl http://localhost:3000/health
```

```json
{ "status": "ok" }
```

### Upload a file

Send an `.xlsx` or `.csv` file of up to 10 MB in the `file` field. The data sheet is not in this repository because it has personal details, so use your own copy.

```bash
curl -F "file=@data-sheet.csv" http://localhost:3000/api/upload
```

```json
{
  "message": "Import completed",
  "totalRows": 100,
  "imported": 99,
  "skipped": [{ "row": 12, "reason": "policy number is missing" }]
}
```

In an `.xlsx` file, format the zip column as text. Otherwise Excel drops a zero at the start of a zip code.

`row` is the row number in the sheet, where row 1 is the header. Uploading the same file again updates the data and does not create duplicates.

### Search policies by username

Upper and lower case are treated the same, and part of a name is enough.

```bash
curl "http://localhost:3000/api/policies/search?username=jane"
```

```json
{
  "count": 1,
  "policies": [
    {
      "_id": "6b35004193a9e654686e18d1",
      "policyNumber": "ABC123",
      "startDate": "2018-11-02T00:00:00.000Z",
      "endDate": "2019-11-02T00:00:00.000Z",
      "userId": {
        "_id": "6b35004193a9e654686e1001",
        "firstName": "Jane Example",
        "email": "jane@example.com",
        "dob": "1980-05-14T00:00:00.000Z",
        "phone": "5550100",
        "address": "1 Example Street",
        "state": "NC",
        "zip": "27601",
        "gender": "Female",
        "userType": "Active Client"
      },
      "categoryId": { "_id": "6b35004193a9e654686e2001", "categoryName": "Personal Auto" },
      "companyId": { "_id": "6b35004193a9e654686e3001", "companyName": "Example Insurance" }
    }
  ]
}
```

It returns 400 if `username` is missing and 404 if no user is found.

### Policies grouped by user

`page` starts at 1. `limit` is 20 by default and 100 at most.

```bash
curl "http://localhost:3000/api/policies/aggregate?page=1&limit=20"
```

```json
{
  "page": 1,
  "limit": 20,
  "users": [
    {
      "_id": "6b35004193a9e654686e1001",
      "totalPolicies": 1,
      "policies": [
        {
          "policyNumber": "ABC123",
          "startDate": "2018-11-02T00:00:00.000Z",
          "endDate": "2019-11-02T00:00:00.000Z",
          "categoryName": "Personal Auto",
          "companyName": "Example Insurance"
        }
      ],
      "firstName": "Jane Example",
      "email": "jane@example.com"
    }
  ]
}
```

### Schedule a message

Use a future day and time. The time is 24-hour Indian time.

```bash
curl -X POST http://localhost:3000/api/messages \
  -H "Content-Type: application/json" \
  -d '{ "message": "Hello", "day": "2027-12-31", "time": "15:30" }'
```

```json
{ "id": "6b35019e40c2ec3b8d98cd40", "runAt": "2027-12-31T10:00:00.000Z" }
```

`runAt` is the same moment in UTC. The message is added to the `messages` collection at that time. To see it:

```bash
docker compose exec mongo mongosh policydb --eval "db.messages.find()"
```

## CPU check and restart

`server.js` is a small parent process that runs the API as a child process. Every 5 seconds it reads the CPU usage of the child. After 3 checks in a row at 70% or more, it restarts the child. One short jump does not cause a restart.

100% means one full CPU core, so a process that uses several cores can go above 100%.

To test it, open the logs in one terminal:

```bash
docker compose logs -f api
```

Then keep the CPU busy for 30 seconds from another terminal:

```bash
curl http://localhost:3000/debug/cpu
```

The logs show the high checks and then the restart. The API answers again about 30 seconds after the call. `docker compose ps` shows that the container itself did not restart. The `/debug/cpu` route exists only when `NODE_ENV=development`.

## Run without Docker (optional)

You need Node.js 24 and MongoDB running on your computer.

```bash
cp .env.example .env
npm install
npm run build
npm start
```

## Assumptions

- "Username" means the user's first name in the sheet. That column holds the full name.
- A user is identified by email and first name together, because different people in the sheet share an email.
- Dates in the sheet are `YYYY-MM-DD`. Rows with another date format are skipped and reported. Real Excel dates also work.
- Gender, address, state, zip, phone and user type can be blank.
- `day` is a date (`YYYY-MM-DD`), and `time` is 24-hour Indian time.
- CPU usage means the Node server process, not the whole computer.
- Accounts store a `userId`, because each account belongs to a user.
- Policies are not linked to agents, because the task does not ask for it.
