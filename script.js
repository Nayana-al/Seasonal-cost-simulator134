
const months = [
    "January", "February", "March", "April",
    "May", "June", "July", "August",
    "September", "October", "November", "December"
];

let chart;

const money = value =>
    "₹" + Number(value).toLocaleString("en-IN", {
        maximumFractionDigits: 2
    });

document.getElementById("simulateBtn").addEventListener("click", runSimulation);

async function runSimulation() {
    const button = document.getElementById("simulateBtn");
    const status = document.getElementById("status");

    const input = {
        monthly_requests: Number(document.getElementById("requests").value),
        peak_month: Number(document.getElementById("peakMonth").value),
        peak_days: Number(document.getElementById("peakDays").value),
        peak_multiplier: Number(document.getElementById("multiplier").value),
        server_capacity: Number(document.getElementById("capacity").value),
        server_cost: Number(document.getElementById("serverCost").value),
        cloud_rate: Number(document.getElementById("cloudRate").value),
        cloud_base: Number(document.getElementById("cloudBase").value)
    };

    if (Object.values(input).some(v => !Number.isFinite(v)) ||
        input.monthly_requests <= 0 ||
        input.peak_month < 0 || input.peak_month > 11 ||
        input.peak_days < 1 || input.peak_days > 31 ||
        input.peak_multiplier < 1 ||
        input.server_capacity <= 0 ||
        input.server_cost < 0 ||
        input.cloud_rate < 0 ||
        input.cloud_base < 0) {
        status.textContent = "Please enter valid input values.";
        return;
    }

    button.disabled = true;
    status.textContent = "Calculating costs...";

    try {
        const response = await fetch("/api/simulate", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(input)
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || "Simulation failed.");
        }

        displayResults(result);
        document.getElementById("results").hidden = false;
        status.textContent = "Simulation completed successfully.";

    } catch (error) {
        status.textContent =
            "Could not connect to the API: " + error.message +
            ". Check that the Python API is running.";
    } finally {
        button.disabled = false;
    }
}

function displayResults(result) {
    document.getElementById("ownedTotal").textContent =
        money(result.owned_total);

    document.getElementById("cloudTotal").textContent =
        money(result.cloud_total);

    document.getElementById("savings").textContent =
        money(result.savings);

    document.getElementById("verdict").textContent =
        result.savings >= 0
        ? `Azure saves ${result.savings_percent}% compared with owned servers.`
        : `Azure costs ${Math.abs(result.savings_percent)}% more than owned servers.`;

    const tbody = document.getElementById("tableBody");
    tbody.innerHTML = "";

    result.monthly_data.forEach(item => {
        const row = document.createElement("tr");

        [
            months[item.month],
            Number(item.requests).toLocaleString("en-IN"),
            item.servers,
            money(item.owned_cost),
            money(item.cloud_cost)
        ].forEach(value => {
            const cell = document.createElement("td");
            cell.textContent = value;
            row.appendChild(cell);
        });

        tbody.appendChild(row);
    });

    const labels = result.monthly_data.map(
        item => months[item.month]
    );

    if (chart) {
        chart.destroy();
    }

    chart = new Chart(document.getElementById("costChart"), {
        type: "bar",
        data: {
            labels,
            datasets: [
                {
                    label: "Owned Servers",
                    data: result.monthly_data.map(x => x.owned_cost)
                },
                {
                    label: "Azure Cloud",
                    data: result.monthly_data.map(x => x.cloud_cost)
                }
            ]
        },
        options: {
            responsive: true,
            scales: {
                y: {
                    beginAtZero: true,
                    title: {
                        display: true,
                        text: "Monthly Cost (₹)"
                    }
                }
            }
        }
    });
}
