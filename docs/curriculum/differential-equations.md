# Differential Equations

Fourier series is an extra slot on the live differential-equations tier. The tier stays at level 18. Calculus stays at level 13. The generator is `web/src/generators/fourier.ts`.

## Fourier series

The interval is (-pi, pi). The sine coefficient is

b_n = (1/pi) times the integral of f(x) sin(n x).

For f(x) = x, b_n = 2 (-1)^{n+1} / n. The first band asks for b_1 or b_2, which are 2 and -1. The last band asks for n b_n, which is 2 or -2.

For the square wave that is -1 on (-pi, 0) and 1 on (0, pi), n pi b_n is 4 when n is odd and 0 when n is even.

A finite series is evaluated at x = 0 or at x = pi/2. At pi/2 only the terms whose mode is odd or even survive, and each survivor is an integer.

The fundamental angular frequency of cos(p x) + sin(q x) is the greatest common divisor of p and q. A constant term does not change it.

Parseval asks for twice the average of f squared over one period. A constant c contributes 2 c^2. Each sine or cosine coefficient contributes its square.

An odd function has a pure sine series. An even function has a pure cosine series. A sum of an even part and an odd part uses both.

## Worked examples

Coefficient. For f(x) = x on (-pi, pi), for n = 1, what is b_n?

Answer: `2`

Evaluation. The Fourier series is 3 + 2 cos(x). At x = 0, what is the value?

Answer: `5`

Frequency. The trigonometric polynomial is cos(2 x) + sin(4 x). What is the fundamental angular frequency?

Answer: `2`

Parseval. The series is 1 + 2 cos(x). Twice the average of f squared over one period is an integer. What is it?

Work: 2 * 1^2 + 2^2 = 6.

Answer: `6`

Symmetry. On (-pi, pi), is the Fourier series of x a pure sine series, a pure cosine series, or both?

Answer: `sine`
