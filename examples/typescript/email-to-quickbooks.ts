/**
 * Ngentix Platform SDK - Reference Demo
 * Email to QuickBooks Invoice
 * 
 * This is the canonical "hello world" for the Platform SDK. It demonstrates:
 * - Unstructured input handling (email)
 * - Document extraction via Onyx
 * - Normalized write to a financial system
 * 
 * The developer sees the full power of the platform — transport abstraction, 
 * ontology normalization, bidirectional system interaction — in a single use 
 * case they immediately recognize.
 */

import { Client } from '@ngentix/sdk';

async function main() {
  // Initialize the client with your API key
  const client = new Client({ apiKey: 'ngx_...' });

  // Step 1 — Get recent emails from connected mail system
  console.log('Fetching recent emails with attachments...');
  const emails = await client.connect('gmail').get('email', {
    filters: { has_attachment: true },
  });

  console.log(`Found ${emails.items.length} emails with attachments`);

  for (const email of emails.items) {
    console.log(`\nProcessing email: ${email.subject}`);

    // Step 2 — Extract invoice from email (body + attachments)
    const extraction = await client.extract.email({
      emailId: email.id,
      extractAttachments: true,
    });

    // Filter for invoice entities
    const invoices = extraction.entities?.filter((e) => e.type === 'invoice') || [];

    if (invoices.length === 0) {
      console.log('  No invoices found in this email');
      continue;
    }

    console.log(`  Found ${invoices.length} invoice(s)`);

    for (const invoice of invoices) {
      // Step 3 — Write normalized invoice to QuickBooks
      console.log('  Writing invoice to QuickBooks...');

      const result = await client.connect('quickbooks').put('invoice', invoice.data);

      const vendor = invoice.data.vendor || 'Unknown';
      console.log(`  ✓ Invoice from ${vendor} -> QBO: ${result.id}`);

      const avgConfidence =
        Object.values(invoice.confidence).reduce((a, b) => a + b, 0) /
        Object.keys(invoice.confidence).length;
      console.log(`    Confidence: ${(avgConfidence * 100).toFixed(0)}%`);
      console.log(`    Credits used: ${result.credits_used || 0}`);
    }
  }

  console.log('\n' + '='.repeat(60));
  console.log('Demo complete!');
  console.log('='.repeat(60));

  // Check usage
  const usage = await client.usage();
  console.log(`\nTotal credits used: ${usage.creditsUsed}`);
  console.log(`Credits remaining: ${usage.creditsRemaining}`);
  console.log(`Account tier: ${usage.tier}`);
}

main().catch((error) => {
  console.error('Error:', error);
  process.exit(1);
});
