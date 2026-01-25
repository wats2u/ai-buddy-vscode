import { ITool } from '../../types';
import { RedmineClient } from '../../../integrations/redmine';

export class SearchRedmineTool implements ITool {
    name = 'search_redmine_issues';
    description = 'Search for Redmine tickets/issues based on a query string.';
    parameters = {
        type: 'object',
        properties: {
            query: { type: 'string', description: 'The search keywords.' },
            limit: { type: 'number', description: 'Max results (default 5)' }
        },
        required: ['query']
    };

    constructor(private redmine: RedmineClient) { }

    async execute(args: any): Promise<string> {
        const { query, limit } = args;
        const results = await this.redmine.searchIssues(query, limit || 5);
        if (results.length === 0) return "No Redmine issues found matching that query.";

        return results.map(r =>
            `[${r.type}] ${r.title} (${r.url})\nDescription: ${r.description || 'N/A'}`
        ).join('\n\n');
    }
}

export class GetRedmineIssueTool implements ITool {
    name = 'get_redmine_issue';
    description = 'Get detailed information about a specific Redmine issue by ID, including updates.';
    parameters = {
        type: 'object',
        properties: {
            id: { type: 'number', description: 'The Issue ID' }
        },
        required: ['id']
    };

    constructor(private redmine: RedmineClient) { }

    async execute(args: any): Promise<string> {
        const { id } = args;
        const issue = await this.redmine.getIssue(id);

        if (!issue) return `Issue #${id} not found.`;

        const branchField = issue.custom_fields?.find((f: any) => f.name === 'Branch');
        const branchValue = branchField ? branchField.value : 'N/A';

        let output = `Issue #${issue.id}: ${issue.subject}\n`;
        output += `Status: ${issue.status.name}, Priority: ${issue.priority.name}\n`;
        output += `Tracker: ${issue.tracker.name}, Branch: ${branchValue}\n`;
        output += `Author: ${issue.author.name}, Assigned To: ${issue.assigned_to ? issue.assigned_to.name : 'Unassigned'}\n`;
        output += `Updated: ${issue.updated_on}\n`;
        output += `Description:\n${issue.description}\n`;

        if (issue.journals && issue.journals.length > 0) {
            output += `\nRecent Updates:\n`;
            issue.journals.forEach((j: any) => {
                if (j.notes) {
                    output += `- [${j.user.name}]: ${j.notes}\n`;
                }
            });
        }

        return output;
    }
}

export class GetMyRedmineIssuesTool implements ITool {
    name = 'get_my_issues';
    description = 'Get open Redmine issues assigned to the current user.';
    parameters = { type: 'object', properties: {} };

    constructor(private redmine: RedmineClient) { }

    async execute(args: any): Promise<string> {
        const issues = await this.redmine.getMyIssues();
        if (issues.length === 0) return "You have no open issues assigned to you.";

        return issues.map(i => {
            const branchField = i.custom_fields?.find((f: any) => f.name === 'Branch');
            const branchValue = branchField ? branchField.value : 'N/A';
            return `#${i.id}: ${i.subject} - Status: ${i.status.name} - Priority: ${i.priority.name} - Tracker: ${i.tracker.name} - Branch: ${branchValue} - Updated: ${i.updated_on} - Author: ${i.author.name}`;
        }).join('\n');
    }
}

export class GetProjectIssuesTool implements ITool {
    name = 'get_project_issues';
    description = 'Get all open issues for the configured project, with pagination.';
    parameters = {
        type: 'object',
        properties: {
            limit: { type: 'number', description: 'Max results (default 20)' }
        }
    };

    constructor(private redmine: RedmineClient) { }

    async execute(args: any): Promise<string> {
        const { limit } = args;
        const result = await this.redmine.getIssues(limit || 20);

        if (result.issues.length === 0) return "No open issues found for this project.";

        const header = `Total Open Issues: ${result.total_count} (showing top ${result.issues.length})\n\n`;
        const issuesList = result.issues.map((i: any) => {
            const branchField = i.custom_fields?.find((f: any) => f.name === 'Branch');
            const branchValue = branchField ? branchField.value : 'N/A';
            return `#${i.id}: ${i.subject} - Status: ${i.status.name} - Priority: ${i.priority.name} - Tracker: ${i.tracker.name} - Branch: ${branchValue} - Updated: ${i.updated_on} - Author: ${i.author.name} - Assigned: ${i.assigned_to ? i.assigned_to.name : 'Unassigned'}`;
        }).join('\n');

        return header + issuesList;
    }
}
