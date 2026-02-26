/**
 * LoanCalc - Professional Loan Calculator
 * Handles mortgage/loan calculations, amortization schedules, and visualizations
 */

// Global chart instance
let loanChart = null;

// Initialize on page load
document.addEventListener('DOMContentLoaded', function() {
    // Initial calculation
    calculateLoan();
    
    // Event listeners
    document.getElementById('loanForm').addEventListener('submit', function(e) {
        e.preventDefault();
        calculateLoan();
    });
    
    // Real-time calculation on input change
    const inputs = document.querySelectorAll('input[type="number"]');
    inputs.forEach(input => {
        input.addEventListener('input', debounce(calculateLoan, 300));
    });
    
    // Toggle schedule visibility
    document.getElementById('toggleSchedule').addEventListener('click', toggleSchedule);
    
    // Export CSV
    document.getElementById('exportBtn').addEventListener('click', exportToCSV);
});

/**
 * Debounce function to limit calculation frequency
 */
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

/**
 * Main calculation function
 */
function calculateLoan() {
    // Get input values
    const loanAmount = parseFloat(document.getElementById('loanAmount').value) || 0;
    const annualRate = parseFloat(document.getElementById('interestRate').value) || 0;
    const loanTermYears = parseInt(document.getElementById('loanTerm').value) || 0;
    const extraPayment = parseFloat(document.getElementById('extraPayment').value) || 0;
    
    if (loanAmount <= 0 || annualRate < 0 || loanTermYears <= 0) {
        return;
    }
    
    // Calculate standard loan (without extra payments)
    const standardResult = calculateLoanDetails(loanAmount, annualRate, loanTermYears, 0);
    
    // Calculate loan with extra payments
    const extraResult = calculateLoanDetails(loanAmount, annualRate, loanTermYears, extraPayment);
    
    // Update UI
    updateResults(extraResult, standardResult);
    updateChart(standardResult, extraResult, extraPayment > 0);
    generateAmortizationTable(extraResult.schedule);
    
    // Show savings if extra payments are made
    if (extraPayment > 0) {
        showSavings(standardResult, extraResult);
    } else {
        hideSavings();
    }
}

/**
 * Calculate loan details including amortization schedule
 */
function calculateLoanDetails(principal, annualRate, years, extraPayment) {
    const monthlyRate = annualRate / 100 / 12;
    const totalPayments = years * 12;
    
    // Calculate monthly payment using standard amortization formula
    let monthlyPayment;
    if (monthlyRate === 0) {
        monthlyPayment = principal / totalPayments;
    } else {
        monthlyPayment = principal * 
            (monthlyRate * Math.pow(1 + monthlyRate, totalPayments)) / 
            (Math.pow(1 + monthlyRate, totalPayments) - 1);
    }
    
    // Generate amortization schedule
    const schedule = [];
    let balance = principal;
    let totalInterest = 0;
    let paymentNumber = 0;
    const startDate = new Date();
    
    while (balance > 0 && paymentNumber < totalPayments * 2) { // Safety limit
        paymentNumber++;
        
        const interestPayment = balance * monthlyRate;
        let principalPayment = monthlyPayment - interestPayment;
        
        // Add extra payment
        const totalPayment = monthlyPayment + extraPayment;
        principalPayment += extraPayment;
        
        // Adjust final payment
        if (principalPayment >= balance) {
            principalPayment = balance;
            balance = 0;
        } else {
            balance -= principalPayment;
        }
        
        totalInterest += interestPayment;
        
        const paymentDate = new Date(startDate);
        paymentDate.setMonth(paymentDate.getMonth() + paymentNumber);
        
        schedule.push({
            paymentNumber,
            paymentDate: paymentDate.toLocaleDateString('en-US', { 
                year: 'numeric', 
                month: 'short' 
            }),
            totalPayment: principalPayment + interestPayment,
            principalPayment,
            interestPayment,
            balance: Math.max(0, balance)
        });
        
        if (balance <= 0) break;
    }
    
    const actualPayments = schedule.length;
    const totalCost = schedule.reduce((sum, p) => sum + p.totalPayment, 0);
    const payoffDate = schedule.length > 0 ? schedule[schedule.length - 1].paymentDate : '-';
    
    return {
        monthlyPayment,
        totalInterest,
        totalCost,
        actualPayments,
        payoffDate,
        schedule
    };
}

/**
 * Update the results display
 */
function updateResults(result, standardResult) {
    document.getElementById('monthlyPayment').textContent = formatCurrency(result.monthlyPayment);
    document.getElementById('totalInterest').textContent = formatCurrency(result.totalInterest);
    document.getElementById('totalCost').textContent = formatCurrency(result.totalCost);
    document.getElementById('payoffDate').textContent = result.payoffDate;
}

/**
 * Show savings from extra payments
 */
function showSavings(standard, extra) {
    const interestSaved = standard.totalInterest - extra.totalInterest;
    const monthsSaved = standard.actualPayments - extra.actualPayments;
    
    document.getElementById('interestSaved').textContent = formatCurrency(interestSaved);
    document.getElementById('monthsSaved').textContent = monthsSaved;
    document.getElementById('savingsHighlight').style.display = 'flex';
}

/**
 * Hide savings section
 */
function hideSavings() {
    document.getElementById('savingsHighlight').style.display = 'none';
}

/**
 * Update the chart visualization
 */
function updateChart(standardResult, extraResult, hasExtraPayment) {
    const ctx = document.getElementById('loanChart').getContext('2d');
    
    // Destroy existing chart
    if (loanChart) {
        loanChart.destroy();
    }
    
    // Prepare data
    const labels = ['Principal', 'Interest'];
    
    if (hasExtraPayment) {
        // Comparison chart
        loanChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: ['Standard Loan', 'With Extra Payments'],
                datasets: [
                    {
                        label: 'Principal',
                        data: [
                            parseFloat(document.getElementById('loanAmount').value),
                            parseFloat(document.getElementById('loanAmount').value)
                        ],
                        backgroundColor: '#1e3a5f',
                        borderRadius: 4
                    },
                    {
                        label: 'Interest',
                        data: [standardResult.totalInterest, extraResult.totalInterest],
                        backgroundColor: ['#e74c3c', '#27ae60'],
                        borderRadius: 4
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            usePointStyle: true,
                            padding: 20
                        }
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                return context.dataset.label + ': ' + formatCurrency(context.raw);
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        stacked: true,
                        grid: {
                            display: false
                        }
                    },
                    y: {
                        stacked: true,
                        ticks: {
                            callback: function(value) {
                                return formatCompactCurrency(value);
                            }
                        }
                    }
                }
            }
        });
    } else {
        // Simple pie chart
        loanChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: labels,
                datasets: [{
                    data: [
                        parseFloat(document.getElementById('loanAmount').value),
                        standardResult.totalInterest
                    ],
                    backgroundColor: ['#1e3a5f', '#3498db'],
                    borderWidth: 0,
                    hoverOffset: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '60%',
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            usePointStyle: true,
                            padding: 20
                        }
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                const total = context.dataset.data.reduce((a, b) => a + b, 0);
                                const percentage = ((context.raw / total) * 100).toFixed(1);
                                return context.label + ': ' + formatCurrency(context.raw) + ' (' + percentage + '%)';
                            }
                        }
                    }
                }
            }
        });
    }
}

/**
 * Generate amortization schedule table
 */
function generateAmortizationTable(schedule) {
    const tbody = document.getElementById('amortizationBody');
    tbody.innerHTML = '';
    
    // Show first 12 months and last month by default, with option to expand
    const displayLimit = 12;
    const displaySchedule = schedule.slice(0, displayLimit);
    
    displaySchedule.forEach(payment => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${payment.paymentNumber}</td>
            <td>${payment.paymentDate}</td>
            <td>${formatCurrency(payment.totalPayment)}</td>
            <td>${formatCurrency(payment.principalPayment)}</td>
            <td>${formatCurrency(payment.interestPayment)}</td>
            <td>${formatCurrency(payment.balance)}</td>
        `;
        tbody.appendChild(row);
    });
    
    // Store full schedule for export
    window.fullSchedule = schedule;
}

/**
 * Toggle schedule visibility
 */
function toggleSchedule() {
    const wrapper = document.getElementById('scheduleWrapper');
    const btn = document.getElementById('toggleSchedule');
    
    if (wrapper.style.display === 'none') {
        wrapper.style.display = 'block';
        btn.textContent = 'Hide Schedule';
        
        // Load full schedule
        const tbody = document.getElementById('amortizationBody');
        tbody.innerHTML = '';
        
        if (window.fullSchedule) {
            window.fullSchedule.forEach(payment => {
                const row = document.createElement('tr');
                row.innerHTML = `
                    <td>${payment.paymentNumber}</td>
                    <td>${payment.paymentDate}</td>
                    <td>${formatCurrency(payment.totalPayment)}</td>
                    <td>${formatCurrency(payment.principalPayment)}</td>
                    <td>${formatCurrency(payment.interestPayment)}</td>
                    <td>${formatCurrency(payment.balance)}</td>
                `;
                tbody.appendChild(row);
            });
        }
    } else {
        wrapper.style.display = 'none';
        btn.textContent = 'Show Schedule';
        
        // Reset to limited view
        if (window.fullSchedule) {
            generateAmortizationTable(window.fullSchedule);
        }
    }
}

/**
 * Export schedule to CSV
 */
function exportToCSV() {
    if (!window.fullSchedule || window.fullSchedule.length === 0) {
        alert('No schedule data to export. Please calculate a loan first.');
        return;
    }
    
    const headers = ['Payment #', 'Payment Date', 'Payment Amount', 'Principal', 'Interest', 'Remaining Balance'];
    const rows = window.fullSchedule.map(p => [
        p.paymentNumber,
        p.paymentDate,
        p.totalPayment.toFixed(2),
        p.principalPayment.toFixed(2),
        p.interestPayment.toFixed(2),
        p.balance.toFixed(2)
    ]);
    
    const csvContent = [
        headers.join(','),
        ...rows.map(row => row.join(','))
    ].join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `loan-amortization-${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
}

/**
 * Format number as currency
 */
function formatCurrency(value) {
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
    }).format(value);
}

/**
 * Format number as compact currency (for chart axes)
 */
function formatCompactCurrency(value) {
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        notation: 'compact',
        maximumFractionDigits: 1
    }).format(value);
}
