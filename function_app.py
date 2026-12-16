
import json
import math
import calendar
import azure.functions as func

app = func.FunctionApp()


@app.route(
    route="simulate",
    methods=["POST"],
    auth_level=func.AuthLevel.ANONYMOUS
)
def simulate(req: func.HttpRequest) -> func.HttpResponse:

    try:
        data = req.get_json()

        monthly_requests = float(data["monthly_requests"])
        peak_month = int(data["peak_month"])
        peak_days = int(data["peak_days"])
        peak_multiplier = float(data["peak_multiplier"])
        server_capacity = float(data["server_capacity"])
        server_cost = float(data["server_cost"])
        cloud_rate = float(data["cloud_rate"])
        cloud_base = float(data["cloud_base"])

        # Validate inputs
        if (
            not all(math.isfinite(x) for x in [
                monthly_requests, peak_multiplier,
                server_capacity, server_cost,
                cloud_rate, cloud_base
            ])
            or monthly_requests <= 0
            or not 0 <= peak_month <= 11
            or not 1 <= peak_days <= 31
            or peak_multiplier < 1
            or server_capacity <= 0
            or min(server_cost, cloud_rate, cloud_base) < 0
        ):
            raise ValueError("Please enter valid input values.")

        monthly_data = []
        owned_total = 0
        cloud_total = 0

        for month in range(12):

            days = calendar.monthrange(2025, month + 1)[1]

            # Base monthly traffic
            requests = monthly_requests

            # Add extra traffic during the seasonal peak
            if month == peak_month:
                if peak_days > days:
                    raise ValueError(
                        "Peak duration cannot exceed the selected month's days."
                    )

                extra_requests = (
                    monthly_requests / days
                ) * peak_days * (peak_multiplier - 1)

                requests += extra_requests

            # Calculate number of owned servers
            servers = max(
                1,
                math.ceil(requests / server_capacity)
            )

            # Owned server cost
            owned_cost = servers * server_cost

            # Azure cloud cost
            cloud_cost = (
                cloud_base +
                (requests / 1_000_000) * cloud_rate
            )

            owned_total += owned_cost
            cloud_total += cloud_cost

            monthly_data.append({
                "month": month,
                "requests": round(requests),
                "servers": servers,
                "owned_cost": round(owned_cost, 2),
                "cloud_cost": round(cloud_cost, 2)
            })

        savings = owned_total - cloud_total

        savings_percent = (
            (savings / owned_total) * 100
            if owned_total > 0 else 0
        )

        result = {
            "owned_total": round(owned_total, 2),
            "cloud_total": round(cloud_total, 2),
            "savings": round(savings, 2),
            "savings_percent": round(savings_percent, 2),
            "monthly_data": monthly_data
        }

        return func.HttpResponse(
            json.dumps(result),
            status_code=200,
            mimetype="application/json"
        )

    except (ValueError, KeyError, TypeError, OverflowError) as error:

        return func.HttpResponse(
            json.dumps({"error": str(error)}),
            status_code=400,
            mimetype="application/json"
        )

    except Exception:
        return func.HttpResponse(
            json.dumps({"error": "An internal server error occurred."}),
            status_code=500,
            mimetype="application/json"
        )
