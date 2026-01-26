<#
.SYNOPSIS
    Provides functions for searching and processing event logs.

.DESCRIPTION
    This script searches event logs by various fields, parses HTML responses, and returns results as JSON objects.
    Adapted from user provided function Search-Events.
#>

[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [string]$BaseUrl,

    [Parameter(Mandatory = $false)]
    [string]$EventId = "",
    
    [Parameter(Mandatory = $false)]
    [string]$ReturnCode = "",
    
    [Parameter(Mandatory = $false)]
    [string]$HostName = "",
    
    [Parameter(Mandatory = $false)]
    [string]$Message = "",
    
    [Parameter(Mandatory = $false)]
    [string]$StartDate = (Get-Date).AddDays(-3).ToString("yyyy-MM-dd"),
    
    [Parameter(Mandatory = $false)]
    [string]$EndDate = (Get-Date).ToString("yyyy-MM-dd")
)

# Helper for debug logging to stderr (captured by Node process)
function Write-DebugLog {
    param([string]$Msg)
    $timestamp = Get-Date -Format "HH:mm:ss"
    [Console]::Error.WriteLine("[$timestamp] [Greylog-Debug] $Msg")
}

Write-DebugLog "Starting search script..."
Write-DebugLog "BaseUrl: $BaseUrl"
Write-DebugLog "Filters - EventId: $EventId, ReturnCode: $ReturnCode, Host: $HostName, Message: $Message"

# Add reference to System.Web for HttpUtility
Add-Type -AssemblyName System.Web

# Function to parse HTML table (internal helper)
function Convert-HtmlTable {
    param (
        [Parameter(Mandatory = $true)]
        [string]$HtmlContent
    )
    
    Write-DebugLog "Parsing HTML content..."
    
    # Extract table rows using regex
    $results = @()
    
    # First, try to find the table
    # First, try to find the table
    if (-not ($HtmlContent -match '(?s)<table[^>]*class="tbl"[^>]*>(?<tableContent>.*?)</table>')) {
        # Try a more generic pattern
        if (-not ($HtmlContent -match '(?s)<table[^>]*>(?<tableContent>.*?)</table>')) {
            Write-DebugLog "Could not find table in HTML content"
            return $results
        }
    }
    
    $tableContent = $matches['tableContent']
    
    # Try to extract the headers
    # USER TRACE SHOWS: <td class="tbl-header">
    $headerPattern = '(?s)<(th|td)[^>]*class="tbl-header"[^>]*>(.*?)</\1>'
    $headerMatches = [regex]::Matches($tableContent, $headerPattern)
    
    if ($headerMatches.Count -eq 0) {
        # Try a more generic pattern if the specific one doesn't match
        $headerPattern = '(?s)<th[^>]*>(.*?)</th>'
        $headerMatches = [regex]::Matches($tableContent, $headerPattern)
    }
    
    # Extract headers
    $headers = @()
    foreach ($match in $headerMatches) {
        $headerText = $match.Groups[2].Value.Trim()
        # Clean up any HTML tags in the header
        $headerText = [System.Text.RegularExpressions.Regex]::Replace($headerText, '<[^>]*>', '')
        $headers += $headerText
    }
    Write-DebugLog "Found $($headers.Count) headers: $($headers -join ', ')"
    
    # If we found headers, extract the rows
    if ($headers.Count -gt 0) {
        # Extract rows
        $rowPattern = '(?s)<tr[^>]*class="tbl-row[^>]*>(.*?)</tr>'
        $rowMatches = [regex]::Matches($tableContent, $rowPattern)
        
        # If no rows found with the specific class, try a more generic pattern
        if ($rowMatches.Count -eq 0) {
            $rowPattern = '(?s)<tr[^>]*>(.*?)</tr>'
            $rowMatches = [regex]::Matches($tableContent, $rowPattern)
        }
        
        Write-DebugLog "Found $($rowMatches.Count) rows."

        foreach ($rowMatch in $rowMatches) {
            $rowHtml = $rowMatch.Groups[1].Value
            
            # Extract cells
            $cellPattern = '(?s)<td[^>]*class="tbl-cell"[^>]*>(.*?)</td>'
            $cellMatches = [regex]::Matches($rowHtml, $cellPattern)
            
            if ($cellMatches.Count -eq 0) {
                # Try a more generic pattern if the specific one doesn't match
                $cellPattern = '(?s)<td[^>]*>(.*?)</td>'
                $cellMatches = [regex]::Matches($rowHtml, $cellPattern)
            }
            
            if ($cellMatches.Count -gt 0) {
                $rowObject = [PSCustomObject]@{}
                
                # Add properties based on headers
                for ($i = 0; $i -lt $headers.Count -and $i -lt $cellMatches.Count; $i++) {
                    $propertyName = $headers[$i]
                    if ([string]::IsNullOrWhiteSpace($propertyName)) {
                        $propertyName = "Column$($i + 1)"
                    }
                    
                    # Clean up property name for PowerShell (remove spaces, special chars)
                    $propertyName = $propertyName -replace '[^a-zA-Z0-9]', ''
                    if ($propertyName -match '^\d') {
                        $propertyName = "Col$propertyName"
                    }
                    
                    $cellValue = $cellMatches[$i].Groups[1].Value.Trim()
                    # Clean up any HTML tags in the cell value
                    $cellValue = [System.Text.RegularExpressions.Regex]::Replace($cellValue, '<[^>]*>', '')
                    
                    # Add the property to the object
                    $rowObject | Add-Member -MemberType NoteProperty -Name $propertyName -Value $cellValue
                }
                
                $results += $rowObject
            }
        }
    }
    
    return $results
}

# Main Script Logic

# Validate that at least one search parameter is provided
if ([string]::IsNullOrWhiteSpace($EventId) -and 
    [string]::IsNullOrWhiteSpace($ReturnCode) -and 
    [string]::IsNullOrWhiteSpace($HostName) -and 
    [string]::IsNullOrWhiteSpace($Message)) {
    Write-Warning "No filters provided. Searching *."
}

# Dates are passed as strings YYYY-MM-DD
$startDateStr = $StartDate
$endDateStr = $EndDate

# Build search query
$searchQuery = ""
if (-not [string]::IsNullOrWhiteSpace($EventId)) {
    $searchQuery += "@eventid=$EventId "
}
if (-not [string]::IsNullOrWhiteSpace($ReturnCode)) {
    $searchQuery += "@returncode=$ReturnCode "
}
if (-not [string]::IsNullOrWhiteSpace($HostName)) {
    $searchQuery += "@host=$HostName "
}
if (-not [string]::IsNullOrWhiteSpace($Message)) {
    $searchQuery += "@message=$Message "
}

$searchQuery = $searchQuery.Trim()
if ([string]::IsNullOrWhiteSpace($searchQuery)) {
    $searchQuery = "*"
}
Write-DebugLog "Target SearchQuery: $searchQuery"

# URL encode the search query
$encodedSearch = [System.Web.HttpUtility]::UrlEncode($searchQuery)

# Parse BaseUrl to get Host for Cookies
try {
    $uri = [System.Uri]$BaseUrl
    $domain = $uri.Host
    
    # Ensure BaseUrl doesn't have trailing slash
    if ($BaseUrl.EndsWith("/")) {
        $BaseUrl = $BaseUrl.Substring(0, $BaseUrl.Length - 1)
    }
    Write-DebugLog "Parsed Domain: $domain"
}
catch {
    Write-Error "Invalid BaseUrl provided: $BaseUrl"
    exit 1
}

# Create session with cookies
$session = New-Object Microsoft.PowerShell.Commands.WebRequestSession
$session.UserAgent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36 Edg/134.0.0.0"

# Set Cookies using parsed domain
$session.Cookies.Add((New-Object System.Net.Cookie("searchfilter", "off", "/", $domain)))
$session.Cookies.Add((New-Object System.Net.Cookie("linesperpage", "100", "/", $domain)))

# Use domain for consent cookies as well (safest default if subdomains not known)
$session.Cookies.Add((New-Object System.Net.Cookie("cookieConsent-STRICTLY_NECESSARY", "true", "/", $domain)))
$session.Cookies.Add((New-Object System.Net.Cookie("cookieConsent-FUNCTIONAL", "true", "/", $domain)))
$session.Cookies.Add((New-Object System.Net.Cookie("cookieConsent-DIAGNOSTIC", "true", "/", $domain)))
$session.Cookies.Add((New-Object System.Net.Cookie("cookieConsent-USAGE", "true", "/", $domain)))

# First, get a session by visiting the main page
try {
    Write-DebugLog "Getting initial session from $BaseUrl/search/ ..."
    $initialResponse = Invoke-WebRequest -UseBasicParsing `
        -Uri "$BaseUrl/search/" `
        -WebSession $session `
        -UseDefaultCredentials
    
    Write-DebugLog "Initial Response Code: $($initialResponse.StatusCode)"

    # Extract PHPSESSID if it was set
    $phpSessionCookie = $initialResponse.Headers["Set-Cookie"] | Where-Object { $_ -match "PHPSESSID=([^;]+)" }
    if ($phpSessionCookie) {
        $phpSessionId = $matches[1]
        Write-DebugLog "PHPSESSID found: $phpSessionId"
        $session.Cookies.Add((New-Object System.Net.Cookie("PHPSESSID", $phpSessionId, "/", $domain)))
    }
    else {
        Write-DebugLog "No PHPSESSID found in headers."
    }
}
catch {
    Write-Error "Error getting initial session: $_"
    exit 1
}

# Visit search page
try {
    Write-DebugLog "Constructing search URL..."
    
    # Visit the search page with our query parameters
    $searchUrl = "$BaseUrl/search/?txtsearch=$encodedSearch&mystartdate=$startDateStr&myenddate=$endDateStr"
    Write-DebugLog "Search URL: $searchUrl"

    $searchResponse = Invoke-WebRequest -UseBasicParsing `
        -Uri $searchUrl `
        -WebSession $session `
        -UseDefaultCredentials
    
    Write-DebugLog "Search Page Response Code: $($searchResponse.StatusCode)"

    # Now make the AJAX request that the page would normally make via JavaScript
    # Define headers for the AJAX request
    $headers = @{
        "Accept"             = "*/*"
        "Accept-Encoding"    = "gzip, deflate, br, zstd"
        "Accept-Language"    = "en-US,en;q=0.9"
        "DNT"                = "1"
        "Referer"            = $searchUrl
        "Sec-Fetch-Dest"     = "empty"
        "Sec-Fetch-Mode"     = "cors"
        "Sec-Fetch-Site"     = "same-origin"
        "sec-ch-ua"          = "`"Chromium`";v=`"134`", `"Not:A-Brand`";v=`"24`", `"Microsoft Edge`";v=`"134`""
        "sec-ch-ua-mobile"   = "?0"
        "sec-ch-ua-platform" = "`"Windows`""
        "X-Requested-With"   = "XMLHttpRequest"
    }
    
    # Make the AJAX request that the JavaScript would normally make
    $ajaxUrl = "$BaseUrl/search/ex1.php?useajax=true"
    Write-DebugLog "AJAX URL: $ajaxUrl"

    $ajaxResponse = Invoke-WebRequest -UseBasicParsing `
        -Uri $ajaxUrl `
        -WebSession $session `
        -Headers $headers
    
    Write-DebugLog "AJAX Response Code: $($ajaxResponse.StatusCode)"
    Write-DebugLog "AJAX Content Length: $($ajaxResponse.Content.Length)"
    
    if (-not [string]::IsNullOrWhiteSpace($ajaxResponse.Content)) {
        # Parse the HTML table
        $parsedResults = Convert-HtmlTable -HtmlContent $ajaxResponse.Content
        
        $rawEvents = @()

        # Check if we found any results
        if ($parsedResults -and $parsedResults.Count -gt 0) {
            Write-DebugLog "Found $($parsedResults.Count) results via Table Parsing."
            $rawEvents = $parsedResults
        }
        else {
            Write-DebugLog "No table results found. Checking fallback method..."
            # Fallback logic
            if ($ajaxResponse.Content -match "Retrieved (\d+) of (\d+)") {
                $resultCount = $matches[1]
                $totalCount = $matches[2]
                Write-DebugLog "Found status text: Retrieved $resultCount of $totalCount"
                
                # Try to extract event data directly from the HTML
                $events = @()
                $rowPattern = '(?s)<tr[^>]*>(.*?)</tr>'
                $rowMatches = [regex]::Matches($ajaxResponse.Content, $rowPattern)
                
                if ($rowMatches.Count -gt 1) {
                    Write-DebugLog "Found $($rowMatches.Count) raw tr rows."
                    # First row is likely headers, skip it
                    for ($i = 1; $i -lt [Math]::Min(21, $rowMatches.Count); $i++) {
                        $rowHtml = $rowMatches[$i].Groups[1].Value
                        $cellPattern = '(?s)<td[^>]*>(.*?)</td>'
                        $cellMatches = [regex]::Matches($rowHtml, $cellPattern)
                        
                        if ($cellMatches.Count -gt 0) {
                            $logEvent = [PSCustomObject]@{
                                Host       = if ($cellMatches.Count -gt 0) { [System.Web.HttpUtility]::HtmlDecode($cellMatches[0].Groups[1].Value.Trim()) } else { "" }
                                Facility   = if ($cellMatches.Count -gt 1) { [System.Web.HttpUtility]::HtmlDecode($cellMatches[1].Groups[1].Value.Trim()) } else { "" }
                                Priority   = if ($cellMatches.Count -gt 2) { [System.Web.HttpUtility]::HtmlDecode($cellMatches[2].Groups[1].Value.Trim()) } else { "" }
                                Datetime   = if ($cellMatches.Count -gt 3) { [System.Web.HttpUtility]::HtmlDecode($cellMatches[3].Groups[1].Value.Trim()) } else { "" }
                                Message    = if ($cellMatches.Count -gt 4) { [System.Web.HttpUtility]::HtmlDecode($cellMatches[4].Groups[1].Value.Trim()) } else { "" }
                                Program    = if ($cellMatches.Count -gt 5) { [System.Web.HttpUtility]::HtmlDecode($cellMatches[5].Groups[1].Value.Trim()) } else { "" }
                                Log        = if ($cellMatches.Count -gt 6) { [System.Web.HttpUtility]::HtmlDecode($cellMatches[6].Groups[1].Value.Trim()) } else { "" }
                                EventId    = if ($cellMatches.Count -gt 7) { [System.Web.HttpUtility]::HtmlDecode($cellMatches[7].Groups[1].Value.Trim()) } else { "" }
                                Source     = if ($cellMatches.Count -gt 8) { [System.Web.HttpUtility]::HtmlDecode($cellMatches[8].Groups[1].Value.Trim()) } else { "" }
                                Username   = if ($cellMatches.Count -gt 9) { [System.Web.HttpUtility]::HtmlDecode($cellMatches[9].Groups[1].Value.Trim()) } else { "" }
                                UserType   = if ($cellMatches.Count -gt 10) { [System.Web.HttpUtility]::HtmlDecode($cellMatches[10].Groups[1].Value.Trim()) } else { "" }
                                ReturnCode = if ($cellMatches.Count -gt 11) { [System.Web.HttpUtility]::HtmlDecode($cellMatches[11].Groups[1].Value.Trim()) } else { "" }
                            }
                            $events += $logEvent
                        }
                    }
                    
                    if ($events.Count -gt 0) {
                        Write-DebugLog "Extracted $($events.Count) events from raw HTML."
                        $rawEvents = $events
                    }
                }
            }
        }
    }
    else {
        Write-DebugLog "AJAX Response Content is empty."
    }
    
    if ($rawEvents -and $rawEvents.Count -gt 0) {
        # Debug: Print available properties on the first object
        $firstProps = $rawEvents[0] | Get-Member -MemberType NoteProperty | Select-Object -ExpandProperty Name
        Write-DebugLog "Available Properties on row 0: $($firstProps -join ', ')"

        # Helper to get first available property value
        function Get-Value {
            param($Obj, $Props)
            foreach ($p in $Props) {
                if ($Obj | Get-Member -Name $p) {
                    $val = $Obj.$p
                    if (-not [string]::IsNullOrWhiteSpace($val)) { return $val }
                }
            }
            return ""
        }

        $formattedEvents = @()
        foreach ($evt in $rawEvents) {
            $formattedEvents += [PSCustomObject]@{
                host       = Get-Value $evt @("host", "Host", "Source", "Hostname")
                datetime   = Get-Value $evt @("datetimerecv", "datetime", "DateTime", "Timestamp", "Date/Time", "Date")
                program    = Get-Value $evt @("program", "facility", "Facility", "Program", "ApplicationName", "Application")
                log        = Get-Value $evt @("log", "message", "Message", "FullMessage", "ShortMessage", "Msg", "Content")
                message    = Get-Value $evt @("message", "Message", "log", "FullMessage", "ShortMessage", "Msg", "Content")
                eventid    = Get-Value $evt @("eventid", "EventId", "EventID", "ID")
                source     = Get-Value $evt @("source", "Source", "ProviderName")
                username   = Get-Value $evt @("username", "Username", "User", "AccountName")
                returncode = Get-Value $evt @("returncode", "ReturnCode", "ResultCode")
            }
        }
        $formattedEvents
    }
    else {
        Write-DebugLog "No events found to return."
        @()
    }
}
catch {
    if ($_.Exception.Message -match "No Records Found") {
        Write-DebugLog "Exception caught: No Records Found."
        @()
    }
    else {
        Write-Error "Error searching for events: $_"
        exit 1
    }
}
