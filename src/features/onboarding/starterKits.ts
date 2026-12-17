export const STARTER_KIT = {
  channels: [
    { name: 'sales-leads', description: 'Track incoming sales leads and follow-ups.' },
    { name: 'gst-compliance', description: 'GST filings, invoices, and compliance updates.' },
  ],
  projects: [
    { name: 'Q4 Sprint Board', description: 'Core deliverables and tasks for Q4.' },
  ],
  knowledgePages: [
    {
      title: 'Employee SOP Wiki',
      collection: 'Operations',
      content: [
        '<ul>',
        '<li><strong>Leave:</strong> Submit leave requests at least 3 days in advance via your manager for approval.</li>',
        '<li><strong>Expenses:</strong> Upload GST receipts within 7 days of spend for monthly reimbursement.</li>',
        '<li><strong>Attendance:</strong> Log daily check-in by 10:00 AM IST and notify your team channel if working remotely.</li>',
        '<li><strong>Data Handling:</strong> Store customer and financial records only in approved workspace folders; never share externally.</li>',
        '<li><strong>Escalation:</strong> Raise urgent blockers to your project lead first, then escalate to the workspace owner if unresolved within 24 hours.</li>',
        '</ul>',
      ].join(''),
    },
  ],
} as const
