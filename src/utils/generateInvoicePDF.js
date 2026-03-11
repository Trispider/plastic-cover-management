// src/utils/generateInvoicePDF.js
import { splitAmount } from './formatAmount';

export const generateInvoicePDF = async (query) => {
  // Create a container for the invoice
  const container = document.createElement('div');
  container.style.cssText = `
    position: absolute;
    left: -9999px;
    top: 0;
    width: 800px;
    padding: 40px;
    background: white;
    font-family: Arial, sans-serif;
  `;

  const items = query.items.filter(i => i.bags > 0);
  const totalWeight = items.reduce((s, i) => s + (parseFloat(i.weight) || 0), 0);
  const { left: totalLeft, right: totalRight } = splitAmount(query.approvedAmount || 0);

  // Group items by brand
  const groupedByBrand = {};
  items.forEach((item) => {
    if (!groupedByBrand[item.brand]) {
      groupedByBrand[item.brand] = {
        brandName: item.brandName,
        brand: item.brand,
        items: []
      };
    }
    groupedByBrand[item.brand].items.push(item);
  });

  // Build table rows with brand headers
  let tableRows = '';
  Object.entries(groupedByBrand).forEach(([brandKey, brandGroup]) => {
    // Brand header row - centered
    tableRows += `
      <tr style="background-color: #f3f4f6;">
        <td colspan="${query.status === 'approved' ? 6 : 4}" style="padding: 10px; border: 1px solid #e5e7eb; font-weight: bold; font-size: 12px; text-align: center;">
          ${brandGroup.brandName} <span style="color: #6b7280; font-weight: 500;">(${brandGroup.brand})</span>
        </td>
      </tr>
    `;
    
    // Product rows for this brand
    brandGroup.items.forEach((item) => {
      const { left: amtLeft, right: amtRight } = splitAmount(item.amount || 0);
      tableRows += `
        <tr>
          <td style="padding: 8px; border: 1px solid #e5e7eb; font-size: 11px;">${item.size}</td>
          <td style="padding: 8px; border: 1px solid #e5e7eb; text-align: center; font-size: 11px;">${item.bagWeight} kg</td>
          <td style="padding: 8px; border: 1px solid #e5e7eb; text-align: center; font-size: 11px;">${item.bags}</td>
          <td style="padding: 8px; border: 1px solid #e5e7eb; text-align: right; font-size: 11px;">${item.weight} kg</td>
          ${query.status === 'approved' ? `
            <td style="padding: 8px; border: 1px solid #e5e7eb; text-align: right; font-size: 11px;">₹${item.rate || '—'}</td>
            <td style="padding: 8px; border: 1px solid #e5e7eb; text-align: right; font-weight: 600; font-size: 11px;">${amtLeft}${amtRight || ''}</td>
          ` : ''}
        </tr>
      `;
    });
  });

  container.innerHTML = `
    <div style="max-width: 800px; margin: 0 auto; font-family: Arial, sans-serif;">
      
      <!-- Header: ESTIMATE (centered) -->
      <div style="text-align: center; margin-bottom: 25px;">
        <h1 style="color: #1f2937; font-size: 28px; margin: 0; font-weight: bold;">ESTIMATE</h1>
      </div>
      
      <!-- Top Info Section: Left (Party, Location, Phone) and Right (Date, Invoice) -->
      <div style="display: flex; justify-content: space-between; margin-bottom: 25px; font-size: 12px;">
        <div>
          <div style="margin-bottom: 8px;"><strong>Party:</strong> ${query.partyName}</div>
          <div style="margin-bottom: 8px;"><strong>Location/Place:</strong> ${query.location || '—'}</div>
          <div><strong>Phone:</strong> ${query.customerPhone}</div>
        </div>
        <div style="text-align: right;">
          <div style="margin-bottom: 8px;"><strong>DATE:</strong> ${query.createdAt}</div>
          <div><strong>BILLING NO:</strong> ${query.invoiceNumber}</div>
        </div>
      </div>
      
      <!-- Single Products Table with Brand Sections -->
      <table style="width: 100%; border-collapse: collapse; border: 1px solid #e5e7eb; font-size: 11px; margin-bottom: 30px;">
        <thead>
          <tr style="background-color: #f3f4f6;">
            <th style="padding: 8px; border: 1px solid #e5e7eb; text-align: left; font-weight: 600; font-size: 11px;">Size</th>
            <th style="padding: 8px; border: 1px solid #e5e7eb; text-align: center; font-weight: 600; font-size: 11px;">Bag Wt</th>
            <th style="padding: 8px; border: 1px solid #e5e7eb; text-align: center; font-weight: 600; font-size: 11px;">Bags</th>
            <th style="padding: 8px; border: 1px solid #e5e7eb; text-align: right; font-weight: 600; font-size: 11px;">Weight</th>
            ${query.status === 'approved' ? `
              <th style="padding: 8px; border: 1px solid #e5e7eb; text-align: right; font-weight: 600; font-size: 11px;">Rate</th>
              <th style="padding: 8px; border: 1px solid #e5e7eb; text-align: right; font-weight: 600; font-size: 11px;">Amount</th>
            ` : ''}
          </tr>
        </thead>
        <tbody>
          ${tableRows}
        </tbody>
      </table>
      
      <!-- Footer Section -->
      <div style="margin-top: 30px; border-top: 2px solid #1f2937; padding-top: 15px;">
        
        <!-- Totals Row -->
        <div style="display: flex; justify-content: space-between; margin-bottom: 15px; font-size: 12px;">
          <div>
            <div style="margin-bottom: 8px;"><strong>Total:</strong> ${query.totalBags} bags</div>
            <div style="margin-bottom: 8px;"><strong>T. Wt:</strong> ${totalWeight.toFixed(2)} kg</div>
            ${query.status === 'approved' ? `<div style="margin-bottom: 8px;"><strong>Amount:</strong> ${totalLeft}${totalRight || ''}</div>` : ''}
          </div>
          <div style="text-align: right;">
            <div style="margin-bottom: 8px;"><strong>Gross:</strong> —</div>
            <div style="margin-bottom: 8px;"><strong>Amount:</strong> ${query.status === 'approved' ? totalLeft + (totalRight || '') : '—'}</div>
          </div>
        </div>
        
        <!-- Manager Name Section -->
        <div style="border-top: 1px solid #d1d5db; padding-top: 12px; font-weight: bold; font-size: 12px;">
          <div><strong>MANAGER NAME:</strong> ${query.managerName || '—'}</div>
        </div>
      </div>
      
    </div>
  `;

  document.body.appendChild(container);

  try {
    // Dynamically import html2canvas and jspdf
    const html2canvas = (await import('html2canvas')).default;
    const { jsPDF } = await import('jspdf');

    // Convert HTML to canvas
    const canvas = await html2canvas(container, {
      scale: 2,
      useCORS: true,
      logging: false,
      backgroundColor: '#ffffff'
    });

    // Create PDF
    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF('p', 'mm', 'a4');
    const imgWidth = 210; // A4 width in mm
    const imgHeight = (canvas.height * imgWidth) / canvas.width;
    
    pdf.addImage(imgData, 'PNG', 0, 0, imgWidth, imgHeight);
    
    // Remove the temporary container
    document.body.removeChild(container);
    
    // Return as blob
    return pdf.output('blob');
  } catch (error) {
    // Remove the temporary container in case of error
    if (document.body.contains(container)) {
      document.body.removeChild(container);
    }
    throw error;
  }
};