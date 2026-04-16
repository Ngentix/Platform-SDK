"""
Ngentix Platform SDK - Reference Demo
Email to QuickBooks Invoice

This is the canonical "hello world" for the Platform SDK. It demonstrates:
- Unstructured input handling (email)
- Document extraction via Onyx
- Normalized write to a financial system

The developer sees the full power of the platform — transport abstraction, 
ontology normalization, bidirectional system interaction — in a single use 
case they immediately recognize.
"""

from ngentix import Client

# Initialize the client with your API key
client = Client(api_key='ngx_...')

# Step 1 — Get recent emails from connected mail system
print("Fetching recent emails with attachments...")
emails = client.connect('gmail').get('email', filters={'has_attachment': True})

print(f"Found {len(emails.items)} emails with attachments")

for email in emails.items:
    print(f"\nProcessing email: {email.get('subject')}")
    
    # Step 2 — Extract invoice from email (body + attachments)
    extraction = client.extract.email(
        email_id=email['id'],
        extract_attachments=True
    )
    
    # Filter for invoice entities
    invoices = [e for e in extraction.entities if e.type == 'invoice']
    
    if not invoices:
        print("  No invoices found in this email")
        continue
    
    print(f"  Found {len(invoices)} invoice(s)")
    
    for invoice in invoices:
        # Step 3 — Write normalized invoice to QuickBooks
        print(f"  Writing invoice to QuickBooks...")
        
        result = client.connect('quickbooks').put('invoice', invoice.data)
        
        vendor = invoice.data.get('vendor', 'Unknown')
        print(f"  ✓ Invoice from {vendor} -> QBO: {result.get('id')}")
        print(f"    Confidence: {sum(invoice.confidence.values()) / len(invoice.confidence):.2%}")
        print(f"    Credits used: {result.get('credits_used', 0)}")

print("\n" + "="*60)
print("Demo complete!")
print("="*60)

# Check usage
usage = client.usage()
print(f"\nTotal credits used: {usage.credits_used}")
print(f"Credits remaining: {usage.credits_remaining}")
print(f"Account tier: {usage.tier}")
