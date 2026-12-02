using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using PulseBoard.Data.Tenancy;

namespace PulseBoard.Api.Tenancy;

public sealed class RequireTenantAttribute : ActionFilterAttribute {
    public override void OnActionExecuting(ActionExecutingContext context)
    {
        var tenant = context.HttpContext.RequestServices.GetRequiredService<ITenantProvider>();
        if (tenant.TenantId is null)
            context.Result = new BadRequestObjectResult(new ProblemDetails
            {
                Title = $"Missing or invalid {HeaderTenantProvider.HeaderName} header."
            });
    }
}