# BRM API Documentation

The BRM (Branch Resource Management) API provides access to device and user data within the system.

**Base URL**: Configurable in settings (default: `https://brm-qa.bethel.jw.org`)

## Authentication

Authentication is handled via **Windows Integrated Authentication (negotiate)**. When using the AI Buddy, the `UseDefaultCredentials` flag is used in PowerShell, meaning it runs under the context of the service account or the user running the process.

## Endpoints

### Listing Branches
`GET /core/settings/branches/list`

### Get Device by Name
`GET /core/branches/:branch_id/devices/:device_name`

**Parameters:**
- `branch_id`: ID of the branch (default: `103`).
- `device_name`: Hostname of the device.

### Get Device by Serial Number
`GET /core/branches/:branch_id/devices/serialnumber/:serial_number`

**Parameters:**
- `branch_id`: ID of the branch (default: `103`).
- `serial_number`: Serial number of the device.

### Search Devices
`POST /core/branches/:branch_id/devices/search?activeOnly=:active_only`

**Parameters:**
- `branch_id`: ID of the branch (default: `103`).
- `active_only`: Boolean (default: `true`).

**Body:**
```json
{
  "filter": "search_term",
  "pageNumber": 1,
  "rowCount": 25,
  "sortOrder": "Asc",
  "sortColumn": "Name",
  "searchFilters": []
}
```

### Get User Account
`GET /core/accounts?domain=:domain&accountName=:account_name`

**Parameters:**
- `domain`: AD Domain (default: `bethel`).
- `account_name`: SAM Account Name (e.g., `jdoe`).

## Example Usage (cURL)

**Get Device by Name:**
```bash
curl --negotiate -u : "https://brm-qa.bethel.jw.org/core/branches/103/devices/USNYCL-12345"
```

## Response Format

The API generally returns JSON objects representing the requested resources.

### Example Device Response (Partial)
```json
{
  "id": 1670436,
  "name": "US-PC-12345",
  "accountName": "DOMAIN\\jdoe",
  "active": true,
  "category": "Computer",
  "deviceTypeName": "Notebook",
  "manufacturer": "HP",
  "model": "HP ProBook 440 14 inch G9 Notebook PC",
  "serialNumber": "5CD2377RT7",
  "biosSerialNumber": "5CD2377RT7",
  "assetTag": "10012345",
  "status": "AssignedToPerson",
  "statusDisplay": "Assigned",
  "branchId": 103,
  "branchName": "United States",
  "buildingName": "Headquarters",
  "accessPermissions": [
    "DeviceManager",
    "DeviceViewer"
  ],
  "adGroups": [
    "Bethel\\Some-Group-Name",
    "Bethel\\Another-Group"
  ],
  "networkInterface": [
    {
      "manufacturer": "Intel Corporation",
      "macAddr": "3C:E9:F7:C5:63:6D",
      "ipAddress": "10.0.0.50",
      "authenticated": true
    }
  ],
  "osName": "Microsoft Windows 11 Pro",
  "osVersion": "23H2",
  "osBuild": 22631,
  "lastHeartbeat": "2025-10-08T20:00:22Z",
  "lastLogonUser": "jdoe",
  "assignedUser": {
    "displayName": "Doe, John",
    "samAccountName": "jdoe"
  },
  "physicalDrive": [
    {
      "model": "SAMSUNG SSD",
      "size": 244191,
      "driveMediaType": "SSD"
    }
  ],
  "software": [
    {
      "appName": "Microsoft Office Professional Plus 2019",
      "version": "16.0.10416.20058"
    },
    {
      "appName": "Google Chrome",
      "version": "133.0.6943.142"
    }
  ],
  "videocard": [
    {
      "description": "Intel(R) Iris(R) Xe Graphics",
      "ram": 2097148
    }
  ],
  "tags": [
    {
      "id": 1234,
      "name": "Department Name"
    }
  ]
}
```

### Example User Response (Partial)
```json
{
  "accountName": "BETHEL\\JDOE",
  "displayName": "Doe, John",
  "emailAddress": "jdoe@example.org",
  "department": "IT Department",
  "enabled": true,
  "internetEmail": true,
  "isAccountLockedOut": false,
  "accountLockoutTime": null,
  "lastLogon": "1/25/2026 2:46 AM",
  "lastPasswordSet": "4/22/2025 8:24 PM",
  "badLogonCount": 0,
  "homePostalAddress": "United States",
  "extensionAttribute1": "USA",
  "memberOfDisplay": [
    "BETHEL\\GROUP-A",
    "BETHEL\\GROUP-B"
  ],
  "employeeId": "1234567",
  "employeeNumber": "uuid-1234-5678",
  "samAccountName": "JDOE",
  "userPrincipalName": "jdoe@bethel.jw.org",
  "guid": "8298841c-...",
  "distinguishedName": "CN=Doe\\, John,OU=Users,DC=bethel,DC=jw,DC=org"
}
```
