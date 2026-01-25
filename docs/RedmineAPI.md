# Redmine API Documentation

The Redmine API provides access to projects, issues, time entries, and other data within the Redmine project management system.

**Official Documentation**: [Redmine REST Issues](https://www.redmine.org/projects/redmine/wiki/Rest_Issues)

## Authentication
Authentication is handled via HTTP Headers:
- `X-Redmine-API-Key`: Your personal API key.
- `X-Redmine-Username`: Your Redmine username (optional, depending on server config).

## Endpoints

### Listing Issues
`GET /issues.json`
`GET /projects/:project_id/issues.json` (Filter by project directly)

**Parameters:**
- `offset`: Skip this number of issues (optional).
- `limit`: Number of issues per page (optional, default 25).
- `sort`: Column to sort with. Append `:desc` to invert the order (e.g. `updated_on:desc`).
- `include`: Fetch associated data (comma separated). Values: `attachments`, `relations`.

**Key Filters:**
- `issue_id`: Get specific issue(s).
- `project_id`: Get issues from a specific project ID.
- `subproject_id`: Get issues from subproject. Use `!*` to exclude subprojects.
- `tracker_id`: Get issues from specific tracker.
- `status_id`: `open` (default), `closed`, `*` (all), or specific ID.
- `assigned_to_id`: User ID or `me`.
- `parent_id`: ID of parent issue.
- `cf_x`: Custom field value (where x is the Custom Field ID).

### Showing an Issue
`GET /issues/[id].json`

**Parameters:**
- `include`: Fetch associated data. Values: `children`, `attachments`, `relations`, `changesets`, `journals` (history), `watchers`.

### Creating an Issue
`POST /issues.json`

**Body:**
```json
{
  "issue": {
    "project_id": 1,
    "subject": "Example",
    "tracker_id": 1,
    "status_id": 1,
    "priority_id": 4,
    "description": "Description here",
    "assigned_to_id": 123,
    "custom_fields": [
      {"id": 1, "value": "Value"}
    ]
  }
}
```

### Updating an Issue
`PUT /issues/[id].json`

**Body:**
```json
{
  "issue": {
    "subject": "Subject changed",
    "notes": "Adding a comment about the update"
  }
}
```

## Example Usage (cURL)

**Get Generic Open Issues:**
```bash
curl -v -X GET "YOUR_REDMINE_URL/projects/YOUR_PROJECT_ID/issues.json?limit=20&status_id=open&sort=updated_on:desc" \
  -H "Content-Type: application/json" \
  -H "X-Redmine-API-Key: YOUR_API_KEY" \
  -H "X-Redmine-Username: YOUR_USERNAME" \
  -H "User-Agent: redmine-cli"
```

## Response Format

The API returns a JSON object containing an array of `issues` and metadata like `total_count`.

### Example JSON Response
```json
{
  "issues": [
    {
      "id": 123456,
      "project": {
        "id": 100,
        "name": "Logistics"
      },
      "tracker": {
        "id": 2,
        "name": "Feature"
      },
      "status": {
        "id": 2,
        "name": "In Progress",
        "is_closed": false
      },
      "priority": {
        "id": 4,
        "name": "Normal"
      },
      "author": {
        "id": 50,
        "name": "John Doe"
      },
      "assigned_to": {
        "id": 60,
        "name": "Jane Smith"
      },
      "fixed_version": {
        "id": 10,
        "name": "2026 Q1"
      },
      "subject": "Example Issue Subject",
      "description": "Detailed description of the issue...",
      "start_date": "2026-01-01",
      "due_date": null,
      "done_ratio": 50,
      "is_private": false,
      "custom_fields": [
        {
          "id": 21,
          "name": "Branch",
          "value": "WHQ"
        },
        {
          "id": 2,
          "name": "Department",
          "value": "Support"
        }
      ],
      "created_on": "2026-01-01T10:00:00Z",
      "updated_on": "2026-01-24T12:00:00Z"
    }
  ],
  "total_count": 1,
  "offset": 0,
  "limit": 20
}
```
