# Calculus: fundamental theorem

These items are part of the live calculus tier, level 13. They are drawn in addition to the existing derivative, integral, limit, series, continuity, symmetry, related-rate, optimization, concavity, and monotonicity problems. The tier does not move.

## Frame

Two parts, both numeric.

Part 1 builds F(x) as an integral with a variable limit. The player evaluates F at a number, or evaluates F' at a number. Part 2 evaluates a definite integral as F(b) − F(a).

Early items use a constant lower limit and an even linear integrand, so the value is an integer. Middle items use a quadratic, so the value may be a fraction, and one derivative item has x as the lower limit. Last-band items use the chain rule on an upper limit x^2, a substitution whose factor is the derivative of the inside, or the quarter-circle integral of the square root of r^2 − x^2. The substitution upper limit is even, so that value is a whole number.

## How answers are graded

An integer, a reduced fraction, or a multiple of pi such as pi/4. Tolerance 0. No card visual.

## Examples

Prompt: FTC. F(x) is the integral from 0 to x of 0 t^2 + 2 t + 1. F at a number is the antiderivative there minus the antiderivative at the lower limit. What is F(3)?

Work: the antiderivative of 2t + 1 is t^2 + t. At 3 that is 12.

Answer: `12`

Prompt: FTC. F(x) is the integral from x to 5 of 0 t^2 + 0 t + 4. The lower limit is the variable, so F' is the negative of the integrand. What is F'(1)?

Answer: `-4`

Prompt: FTC. What is the integral from 0 to 2 of 2 x times (x^2 + 1) dx? The factor 2 x is the derivative of the inside.

Work: (4 + 1)^2 / 2 − 1/2 = 12.

Answer: `12`

Prompt: FTC. What is the integral from 0 to 1 of the square root of 1 - x^2 dx? The integral is a quarter circle of that radius.

Answer: `pi/4`

## Epsilon-delta limits

These items use the same calculus tier. Answers are an integer, a reduced fraction, or yes/no. No written proof.

For a linear function, the largest delta is epsilon divided by the absolute value of the slope. A candidate works when it is positive and no larger than that. One item asks for the smaller choice, epsilon divided by twice the absolute slope.

For f(x) = x^2, the prompt gives the bound that comes from keeping x within 1 of the point. Delta is the minimum of 1 and epsilon divided by that bound.

For the sequence c/n with limit 0 and epsilon 1/k, the smallest integer N is c times k.

Prompt: Epsilon. Let f(x) = 2 x + 1. As x approaches 3, the limit is 7. The slope is 2. Epsilon is 1/5. What is the largest delta?

Answer: `1/10`

Prompt: Epsilon. The sequence terms are 3/n and the limit is 0. Epsilon is 1/4. What is the smallest integer N such that the absolute value of a term is less than epsilon for every n > N?

Answer: `12`

## Trigonometric substitution

Same calculus tier. The player names the substitution, or enters a clean value.

Square root of a^2 − x^2 uses x = a sin(theta). One over (a^2 + x^2), and the square root of x^2 + a^2, use x = a tan(theta). Square root of x^2 − a^2 uses x = a sec(theta).

From 0 to a, the square root of a^2 − x^2 is a quarter circle, pi a^2 / 4. One over (a^2 + x^2) is pi / (4a).

The last band asks for the whole value of the square root of x^2 − a^2 or x^2 + a^2. That value is an integer plus or minus (a^2 / 2) times the natural log of an integer. Enter the integer, then the integer inside the log.

Prompt: Trig sub. Use x = 2 tan(theta). What is the integral from 0 to 2 of 1 over (4 + x^2)?

Answer: `pi/8`

Prompt: Trig sub. Use x = 3 sec(theta). What is the integral from 3 to 5 of the square root of x^2 - 9? The value is an integer minus (9 / 2) times the natural log of an integer. Enter the integer, then the integer inside the log.

Work: the algebraic term is (1/2) * 5 * 4 = 10. The log argument is (5 + 4) / 3 = 3.

Answer: `10, 3`

## U-substitution

Same calculus tier. Early items are integers. Later items include fractions and a natural-log argument.

A factor of 6 x in front of (x^2 + s)^2 clears the chain rule, so the value from 0 to b is (b^2 + s)^3 − s^3. The factor is 8 x when the power is 3.

Sin(x) cos(x) from 0 to pi/2 uses u = sin(x). The constant in front of x e to the x^2 is half of the printed factor. One over (1 + x)^2 from 0 to b is b / (b + 1).

One over (1 + x) is a natural log. The answer is the integer (1 + upper) / (1 + lower).

Prompt: U sub. Let u = x^2 + 1. What is the integral from 0 to 1 of 6 x (x^2 + 1)^2 dx?

Answer: `7`

Prompt: U sub. Let u = 1 + x. What is the integral from 1 to 5 of 1/(1 + x) dx? The value is the natural log of an integer. Enter that integer.

Work: ln 6 − ln 2 = ln 3.

Answer: `3`

## Integration by parts

Same calculus tier. One round comes first. The last band applies the formula twice. Answers are integers, multiples of pi, or a short pair of integers.

The integral of x sin(x) from 0 to pi/2 equals the printed factor. From 0 to pi it is that factor times pi. The integral of x e to the x from 0 to 1 equals the printed factor. The integral of x cos(x) from 0 to pi is negative two times the factor. The integral of ln(x) from 1 to e equals the printed factor.

The antiderivative of x to a power times ln(x) has a second term whose denominator is the square of one more than that power.

The integral of x^2 cos(x) from 0 to pi is a negative multiple of pi. The integral of x^2 e to the x from 0 to 1 is an integer times e, minus an integer. The antiderivative of x^2 e to the x is e to the x times x^2 − 2x + 2, and one item asks for that quadratic at an integer.

Prompt: Parts. Let u = x and dv = e^x dx. What is the integral from 0 to 1 of x e to the x dx?

Answer: `1`

Prompt: Parts. Let u = x and dv = sin(x) dx. What is the integral from 0 to pi of x sin(x) dx?

Answer: `pi`

Prompt: Parts. Let u = x^2 and dv = cos(x) dx. What is the integral from 0 to pi of x^2 cos(x) dx?

Answer: `-2pi`
