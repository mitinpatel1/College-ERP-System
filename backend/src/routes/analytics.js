const express = require('express');
const router = express.Router();
const {
  Employee, Attendance, Sale, Purchase, Inventory, Payroll, Notification
} = require('../models');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const { GoogleGenerativeAI } = require('@google/generative-ai');

router.get('/dashboard-summary', authenticateToken, authorizeRoles('Admin', 'Manager'), async (req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0];
    const [
      employeeTotal, employeeActive, attendanceLogged, attendancePresent,
      paidSales, unpaidSales, receivedPurchases, lowStock, recentNotifications
    ] = await Promise.all([
      Employee.countDocuments(),
      Employee.countDocuments({ status: 'Active' }),
      Attendance.countDocuments({ date: today }),
      Attendance.countDocuments({ date: today, status: { $in: ['Present', 'Late'] } }),
      Sale.aggregate([{ $match: { status: 'Paid' } }, { $group: { _id: null, total: { $sum: '$total_amount' } } }]),
      Sale.aggregate([{ $match: { status: 'Unpaid' } }, { $group: { _id: null, total: { $sum: '$total_amount' } } }]),
      Purchase.aggregate([{ $match: { status: 'Received' } }, { $group: { _id: null, total: { $sum: '$total_amount' } } }]),
      Inventory.countDocuments({ $expr: { $lt: ['$quantity', '$reorder_level'] } }),
      Notification.find().sort({ id: -1 }).limit(5).lean()
    ]);
    const revenue = paidSales[0]?.total || 0;
    const receivables = unpaidSales[0]?.total || 0;
    const expenses = receivedPurchases[0]?.total || 0;
    res.json({
      employees: { total: employeeTotal, active: employeeActive },
      attendanceToday: {
        logged: attendanceLogged,
        present: attendancePresent,
        rate: employeeActive > 0 ? Math.round((attendancePresent / employeeActive) * 100) : 0
      },
      finance: {
        revenue: Math.round(revenue * 100) / 100,
        receivables: Math.round(receivables * 100) / 100,
        expenses: Math.round(expenses * 100) / 100,
        netCashFlow: Math.round((revenue - expenses) * 100) / 100
      },
      inventory: { lowStockItems: lowStock },
      notifications: recentNotifications.map(notification => {
        const result = { ...notification };
        delete result._id;
        return result;
      })
    });
  } catch (err) {
    console.error('Fetch dashboard summary error:', err);
    res.status(500).json({ error: 'Server error compiling dashboard analytics.' });
  }
});

router.get('/charts-data', authenticateToken, authorizeRoles('Admin', 'Manager'), async (req, res) => {
  try {
    const [salesData, purchasesData, payrollData, categoryData] = await Promise.all([
      Sale.aggregate([
        { $match: { status: 'Paid' } },
        { $group: { _id: { $substrBytes: ['$date', 0, 7] }, total: { $sum: '$total_amount' } } },
        { $sort: { _id: 1 } },
        { $limit: 12 },
        { $project: { _id: 0, month: '$_id', total: 1 } }
      ]),
      Purchase.aggregate([
        { $match: { status: 'Received' } },
        { $group: { _id: { $substrBytes: ['$date', 0, 7] }, total: { $sum: '$total_amount' } } },
        { $sort: { _id: 1 } },
        { $limit: 12 },
        { $project: { _id: 0, month: '$_id', total: 1 } }
      ]),
      Payroll.aggregate([
        { $match: { status: 'Paid' } },
        { $group: {
          _id: {
            $concat: [
              { $toString: '$year' },
              '-',
              { $cond: [{ $lt: ['$month', 10] }, '0', ''] },
              { $toString: '$month' }
            ]
          },
          total: { $sum: '$net_salary' }
        } },
        { $sort: { _id: 1 } },
        { $limit: 12 },
        { $project: { _id: 0, month: '$_id', total: 1 } }
      ]),
      Inventory.aggregate([
        { $group: { _id: '$category', count: { $sum: 1 }, stock: { $sum: '$quantity' } } },
        { $project: { _id: 0, category: '$_id', count: 1, stock: 1 } }
      ])
    ]);
    const months = [...new Set([
      ...salesData.map(item => item.month),
      ...purchasesData.map(item => item.month),
      ...payrollData.map(item => item.month)
    ])].sort();
    const chartData = months.map(month => ({
      month,
      Sales: Math.round((salesData.find(item => item.month === month)?.total || 0) * 100) / 100,
      Purchases: Math.round((purchasesData.find(item => item.month === month)?.total || 0) * 100) / 100,
      Payroll: Math.round((payrollData.find(item => item.month === month)?.total || 0) * 100) / 100
    }));
    res.json({ financialTimeline: chartData, inventoryDistribution: categoryData });
  } catch (err) {
    console.error('Fetch charts error:', err);
    res.status(500).json({ error: 'Server error generating chart statistics.' });
  }
});

router.get('/ai-insights', authenticateToken, authorizeRoles('Admin', 'Manager'), async (req, res) => {
  try {
    const [
      salesMetrics, purchaseMetrics, inventoryStock, totalEmployees, attendanceStats
    ] = await Promise.all([
      Sale.find().sort({ date: -1 }).limit(10).select({ invoice_number: 1, total_amount: 1, status: 1, date: 1, _id: 0 }).lean(),
      Purchase.find().sort({ date: -1 }).limit(5).select({ order_number: 1, total_amount: 1, status: 1, date: 1, _id: 0 }).lean(),
      Inventory.find().select({ name: 1, sku: 1, quantity: 1, reorder_level: 1, unit_price: 1, _id: 0 }).lean(),
      Employee.countDocuments(),
      Attendance.aggregate([
        { $group: {
          _id: null,
          total_days: { $sum: 1 },
          late_days: { $sum: { $cond: [{ $eq: ['$status', 'Late'] }, 1, 0] } }
        } }
      ])
    ]);
    const attendance = attendanceStats[0] || { total_days: 0, late_days: 0 };
    const statsSummary = {
      totalEmployees,
      attendanceLatenessRate: attendance.total_days
        ? Math.round((attendance.late_days / attendance.total_days) * 100)
        : 0,
      inventorySummary: inventoryStock.map(item => ({
        name: item.name, sku: item.sku, qty: item.quantity, reorder: item.reorder_level, price: item.unit_price
      })),
      recentSales: salesMetrics.map(sale => ({
        inv: sale.invoice_number, amount: sale.total_amount, status: sale.status
      })),
      recentPurchases: purchaseMetrics.map(purchase => ({
        po: purchase.order_number, amount: purchase.total_amount, status: purchase.status
      }))
    };
    const prompt = `
      You are an AI ERP Analyst. Analyze the following enterprise resource planning data:
      Employees: ${statsSummary.totalEmployees}
      Lateness Rate: ${statsSummary.attendanceLatenessRate}%
      Inventory Products: ${JSON.stringify(statsSummary.inventorySummary)}
      Recent Sales Invoices: ${JSON.stringify(statsSummary.recentSales)}
      Recent Procurement Bills: ${JSON.stringify(statsSummary.recentPurchases)}

      Provide a concise audit containing:
      1. Business Health Check: High-level overview of revenue vs. costs.
      2. Supply Chain Insights: Critical stock recommendations or items requiring purchasing.
      3. Operational Insights: Staff productivity, lateness review, and payroll load.
      4. Key Strategic Advice: 3 actionable items to maximize revenue and reduce waste this month.

      Keep the layout clean with bold titles, bullets, and concise professional analysis.
    `;
    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey && apiKey.trim() !== '') {
      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
      const result = await model.generateContent(prompt);
      return res.json({ provider: 'Gemini AI', insights: (await result.response).text() });
    }
    res.json({
      provider: 'Local Fallback Engine',
      insights: generateLocalInsights(statsSummary)
    });
  } catch (err) {
    console.error('AI Insights compiling error:', err);
    res.status(500).json({ error: 'Server error generating business insights.' });
  }
});

function generateLocalInsights(data) {
  const lowStockList = data.inventorySummary.filter(item => item.qty < item.reorder);
  const outOfStockList = data.inventorySummary.filter(item => item.qty === 0);
  const totalSales = data.recentSales.reduce((sum, sale) => sum + sale.amount, 0);
  const totalPurchases = data.recentPurchases.reduce((sum, purchase) => sum + purchase.amount, 0);
  let stockAdvice;
  if (outOfStockList.length) {
    stockAdvice = `⚠️ **CRITICAL INVENTORY ALERT:** The following products are completely **OUT OF STOCK**: ${outOfStockList.map(item => item.name).join(', ')}. Create Procurement orders (PO) immediately to prevent lost sales.`;
  } else if (lowStockList.length) {
    stockAdvice = `⚠️ **REORDER ALERT:** ${lowStockList.length} items are running below reorder thresholds. Consider reordering: ${lowStockList.slice(0, 3).map(item => item.name).join(', ')}.`;
  } else {
    stockAdvice = '✅ **INVENTORY STABLE:** All inventory items are currently above safety thresholds. Stock levels are healthy.';
  }
  const netMargin = totalSales - totalPurchases;
  const financeAdvice = netMargin < 0
    ? `📉 **FINANCIAL CAUTION:** Recent expenditures ($${totalPurchases.toFixed(2)}) exceed recent invoiced revenue ($${totalSales.toFixed(2)}). Cash flow is negative by **-$${Math.abs(netMargin).toFixed(2)}**. Verify pending sales collections.`
    : `📈 **FINANCIAL STRENGTH:** Revenue flows are positive. Net margin on recent transactions is **+$${netMargin.toFixed(2)}**. Reinvestment or payroll expansions can be safely planned.`;
  const operationsAdvice = data.attendanceLatenessRate > 15
    ? `⏰ **OPERATIONAL WARNING:** Lateness rate is currently elevated at **${data.attendanceLatenessRate}%**. This indicates potential issues in organizational attendance. Consider checking check-in protocols or flexible timing policies.`
    : `✅ **OPERATIONAL EFFICIENCY:** Attendance records display strong discipline. Lateness rate is low at **${data.attendanceLatenessRate}%**. Employee engagement remains high.`;
  const averageValue = data.inventorySummary.reduce((sum, item) => sum + item.price, 0) /
    (data.inventorySummary.length || 1);
  return `
### 📊 Business Health Check
${financeAdvice}

### 📦 Supply Chain & Warehousing
${stockAdvice}
- Total tracked SKU catalogs: **${data.inventorySummary.length}** items.
- Average item value: **$${averageValue.toFixed(2)}**.

### 👥 Human Resources & Attendance
${operationsAdvice}
- Active workforce: **${data.totalEmployees}** registered employees.
- Unpaid leave requests requiring review: **Pending**.

### 🎯 Key Strategic Recommendations
1. **Accelerate AR Collection:** Send reminders for pending invoices (recent unpaid: **$${data.recentSales.filter(sale => sale.status !== 'Paid').reduce((sum, sale) => sum + sale.amount, 0).toFixed(2)}**).
2. **Automate Reorders:** Establish scheduled purchase pipelines for low-stock SKUs to avoid retail delays.
3. **Staff Review:** Initiate regular checks of the clock-in records to optimize productivity parameters and check scheduling overlaps.
  `.trim();
}

module.exports = router;
