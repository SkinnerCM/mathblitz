# Statistics

Strategy for a future Math Blitz subject. Lesson design only. No generator and no grader change.

## Placement

| Field | Value |
| --- | --- |
| Tier id | `statistics` |
| Level | 17 |
| Title | Statistics |
| Summary line | Intervals, tests, and sample size. |
| Chain predecessor | Convex optimization (level 16) |
| Chain successor | Tensors (level 18) |
| Points per correct answer | 6,553,600 |
| Clears to open the next tier | 36 |
| `minScore` to open this tier | 209,715,400 |

`pointsFor(17) = 100 * 2^16`. `clearsToAdvance(17) = 36`. The chain gate is 34 correct convex-optimization answers and `highWater` at least 209,715,400.

Conceptual prerequisite: the probability tier's normal curve and z-score. This subject does not reteach them. A z-score appears only as the numerator of a test statistic or inside a margin the prompt already sets up. The asked answer is an interval end, a test statistic, a sample size, or a reject decision.

Critical values are always in the prompt. The player does not memorize a z table, a t table, a chi-square table, or an F table.

## How answers are graded

Numbers or a `ChoiceSpec`. No paragraphs.

Exact items use tolerance 0. Fraction answers use `Enter an integer or a fraction such as 3/4.` The standard error 1/20 is the fraction `1/20`, not a rounded decimal.

Items that use 1.96:

- The hint says `Round half up to 2 decimals.`
- Tolerance is 0.005, half of the last displayed unit, matching the shared convention.
- Prefer a template whose exact value is already a two-decimal number, so the rounded answer is not a second rounding of a long tail.

Early items avoid 1.96 and use a critical value of 2 given in the prompt, so the arithmetic stays integral.

Sample size that is not a perfect square uses an integer answer: the prompt says to round up to the next whole person, tolerance stays 0, and the hint is `Enter an integer.`

**Implementation note.** Bands use this tier's solved count. `makeProblem` does not receive it today. This file does not change that function. Scalar-multiple equivalence does not apply. Every numeric answer here is unique.

## Topic progression

1. Update a sample mean when one observation is added. Then the standard error σ / √n, then the standard error of a sample proportion when the prompt gives p.
2. A z confidence interval for a mean, critical value given. Ask for one endpoint or the margin.
3. A t interval for a mean, critical value and degrees of freedom given. Same answer shapes.
4. A chi-square interval for a variance. The prompt gives both critical values and says which is the upper one.
5. An F statistic as a ratio of sample variances, then reject or not against a given critical value.
6. A hypothesis test: compute the z or t statistic, then a separate choice to reject or not. One item asks for the Type I error rate when α is given.
7. Sample size for a requested margin of error.

## Question types and examples

### Sampling

**Type.** A new sample mean. Band: early. This is not an expectation identity. The player updates a mean.

Prompt: Four observations average 10. A fifth observation is 20. What is the new average?

Work: (40 + 20) / 5 = 12.

Answer: `12`

Tolerance: 0

formatHint: `Enter an integer.`

**Type.** Standard error of the mean. Band: early.

Prompt: A sample of 16 draws comes from a population with standard deviation 4. What is the standard error of the sample mean?

Work: 4 / √16 = 1.

Answer: `1`

Tolerance: 0

formatHint: `Enter an integer.`

**Type.** Standard error of a proportion. Band: mid.

Prompt: A sample proportion is 1/2 from a sample of 100. Using the square root of p(1 − p) / n, what is the standard error?

Work: √(0.25 / 100) = 1/20.

Answer: `1/20`

Tolerance: 0

formatHint: `Enter an integer or a fraction such as 3/4.`

Do not ask for a combination, a conditional probability, or a Bayes update.

### Normal intervals

**Type.** Lower endpoint with a critical value of 2. Band: early.

Prompt: The sample mean is 20, the sample size is 16, and the known population standard deviation is 4. The critical value is given as 2. What is the lower end of the confidence interval for the mean?

Work: standard error 1, margin 2, lower end 18.

Answer: `18`

Tolerance: 0

formatHint: `Enter an integer.`

**Type.** The same interval with 1.96. Band: mid.

Prompt: Same sample, but the critical value is 1.96. What is the lower end? Round half up to 2 decimals.

Work: 20 − 1.96 = 18.04.

Answer: `18.04`

Tolerance: 0.005

formatHint: `Round half up to 2 decimals.`

### t intervals

**Type.** Upper endpoint with a stated t critical value. Band: mid.

Prompt: The sample mean is 12, n = 9, and the sample standard deviation is 3. The t critical value for 8 degrees of freedom is given as 3. What is the upper end of the interval for the mean?

Work: standard error 3 / 3 = 1, margin 3, upper end 15.

Answer: `15`

Tolerance: 0

formatHint: `Enter an integer.`

The lesson text tells the player that a published t table would replace the 3, and that the prompt will always carry the number. A later template may give 2.31 and ask for a two-decimal endpoint with tolerance 0.005. The hint must say `Round half up to 2 decimals.`

Early critical values in this document are simplified so the arithmetic is exact: t = 3 instead of about 2.306 for 8 degrees of freedom, and chi-square bounds 4 and 16 instead of about 0.484 and 11.14 for 4 degrees of freedom. The prompt always says the number is given. The lesson says these early numbers are not the table values. The late sample-size item uses the real 1.96. A late t or chi-square template should use a rounded table value, tolerance 0.005, and the same two-decimal hint, so players do not memorize the simplified stand-ins.

### Chi-square intervals for a variance

Formula, stated in the lesson and not left for the player to recall from a table:

- Lower end = (n − 1) s^2 / χ²_upper
- Upper end = (n − 1) s^2 / χ²_lower

**Type.** Lower end. Band: late.

Prompt: n = 5 and the sample variance is 8. The chi-square critical values are given as 4 and 16, and 16 is the upper one. What is the lower end of the confidence interval for the variance?

Work: (4 · 8) / 16 = 2.

Answer: `2`

Tolerance: 0

formatHint: `Enter an integer.`

Companion: the upper end is (4 · 8) / 4 = 8. Ask that on a different draw so the two answers are not on screen together.

### F and a variance ratio

**Type.** The statistic. Band: late.

Prompt: One sample variance is 8 and the other is 2. What is the F statistic, larger variance divided by smaller?

Answer: `4`

Tolerance: 0

formatHint: `Enter an integer.`

**Type.** Decision against a given critical value. Band: late. Choice.

Prompt: The F statistic is 4 and the critical value is given as 5. At this level, do you reject equal variances?

formatHint: `Enter reject (r) or fail (f).`

Choice: correct token `fail`, letter f, label "fail to reject". Option: token `reject`, letter r. The statistic does not clear 5.

Companion with the other decision: variances 18 and 2, so F = 9, critical value 4. Correct token `reject`.

### Hypothesis tests

**Type.** The z statistic. Band: mid. Unique integer. The prompt does not ask "what is the z-score of this raw score?" That question is already on the probability tier.

Prompt: The null mean is 50. The sample mean is 54, the known standard deviation is 8, and n = 16. What is the test statistic (sample mean minus null mean, divided by the standard error)?

Work: standard error 8 / 4 = 2. Statistic (54 − 50) / 2 = 2.

Answer: `2`

Tolerance: 0

formatHint: `Enter an integer.`

**Type.** Reject or not. Band: mid. Choice. Separate from the item that asks for the statistic.

Prompt: A two-sided test has statistic 2 and critical value 1.96. What is the decision?

formatHint: `Enter reject (r) or fail (f).`

Choice: correct token `reject`, letter r. Option token `fail`, letter f.

One-sided companion: the alternative is "mean greater than 50", the statistic is 1.2, and the critical value is given as 1.64. Correct token `fail`.

**Type.** Type I error rate. Band: late.

Prompt: A test is built at α = 0.05. When the null hypothesis is true, what is the probability that the test rejects it? Enter a fraction.

Answer: `1/20`

Tolerance: 0

formatHint: `Enter an integer or a fraction such as 3/4.`

This is the definition of the level of the test. It is not a Bayes problem and not a conditional-probability table.

### Sample size

**Type.** Perfect square. Band: early.

Prompt: You want a margin of error of 2. The population standard deviation is 10 and the critical value is 2. What sample size do you need? Use n = (critical value times σ divided by the margin) squared.

Work: (2 · 10 / 2)^2 = 100.

Answer: `100`

Tolerance: 0

formatHint: `Enter an integer.`

**Type.** Round up. Band: late.

Prompt: You want a margin of error of 2. The population standard deviation is 10 and the critical value is 1.96. What sample size do you need? Round up to the next whole person.

Work: (1.96 · 10 / 2)^2 = 9.8^2 = 96.04, which rounds up to 97.

Answer: `97`

Tolerance: 0

formatHint: `Enter an integer.`

## Difficulty ramp

| Band | Solved count on this tier | Draws from |
| --- | --- | --- |
| Early | 0–7 | Updated sample mean, standard error with a perfect square root, z interval with critical value 2, sample size 100. |
| Mid | 8–19 | Proportion standard error, z interval with 1.96 and two-decimal rounding, t interval with a stated t, the integer test statistic, reject or fail when the comparison is obvious. |
| Late | 20 and above | Chi-square variance bound, F ratio and its decision, Type I error as 1/20, sample size that must round up. |

**Implementation note.** Selecting a band requires the solved count. `makeProblem` does not take it yet. Any 1.96 (or other table) template states `Round half up to 2 decimals.` and uses tolerance 0.005. Integer templates keep tolerance 0.

## Progression fit

Opens after 34 correct convex-optimization answers and `highWater` ≥ 209,715,400. Each correct answer adds 6,553,600 and one solve. Each wrong answer subtracts 6,553,600. Tensors opens after 36 correct answers here, together with the next `minScore`. The unlock rule is unchanged.

## Non-overlap

Do not regenerate any of these probability templates:

- Combinations, permutations, inclusion-exclusion.
- Conditional probability, Bayes.
- Binomial probabilities, geometric variance, Poisson moments.
- Uniform draws, linearity of expectation, scaled variance, covariance.
- A standalone z-score of one raw score, or the mean and variance of a two-point distribution.

Distributions in this subject are the sampling distributions used to build an interval or a test: normal (via a given z critical value), t, chi-square, and F. The player is told the critical value and computes an end, a statistic, or a decision.

## Later visuals

Optional: `plot` with the existing bell curve for a z interval, `bars` for a small sample whose mean is being updated. Do not draw a table the player would have to look up. The critical value is text in the prompt.

## Correlation and regression

These six prompts are on the live Statistics playlist, mixed in as one extra draw beside the interval and test problems. The live tier is level 23. Bands still follow that playlist’s solved count: under 8, 8–19, and 20 or more. No new tier and no CLI menu item. Answers are an integer, a fraction, or a listed label.

Strength uses one stated rule, printed on every label question: an absolute value of 1 is strong, at least 1/2 and below 1 is moderate, above 0 and below 1/2 is weak, and 0 is none.

1. **Correlation.** Prompt starts with “Correlation.” Early points have r equal to −1, 0, or 1. Middle points have r equal to 2/5, 3/5, or −3/5. Late either gives the three deviation sums, or gives r and asks for the strength label.
2. **Scatter.** Prompt starts with “Scatter.” Early and middle ask for the direction: positive (p), negative (n), or none (o). Late describes the pattern in words and asks for the strength label. A line means strong, a clear but imperfect pattern means moderate, a loose cloud means weak, and no linear pattern means none.
3. **Regression.** Prompt starts with “Regression.” Early points lie on y = 2x + 1 or y = −2x + 5, and the question asks for the slope or the intercept. Middle points lie on y = (3/5)x + 4, and the question asks for one of those. Late asks for the slope and then the intercept.
4. **Prediction.** Prompt starts with “Prediction.” The line is given. Early uses y = 2x + 1. Middle uses y = (1/2)x + 3 with an even x. Late uses y = (3/5)x + 4 with x a multiple of 5. The predicted y is an integer.
5. **Residual.** Prompt starts with “Residual.” Same lines. The residual is observed y minus the y on the line, an integer from −3 to 3.
6. **R squared.** Prompt starts with “R squared.” Early r is −1, 0, or 1, so r squared is 1 or 0. Middle r squared is 9/25 or 4/25. Late also asks what percent of the variance that fraction is.

## Degrees of freedom

These prompts are a second extra draw on the same Statistics playlist. The t-interval and chi-square interval problems still state a critical value and ask for an end of the interval. This draw asks for the degrees of freedom themselves, as an integer. No new tier and no CLI menu item.

1. **Single-sample mean.** First band. Prompt starts with “Degrees of freedom.” One sample of size n is used for a mean. The answer is n − 1.
2. **Single-sample variance.** Middle band. One sample is used for a variance. The answer is n − 1.
3. **Chi-square variance interval.** Middle band. A chi-square interval for a variance uses one sample of size n. The answer is n − 1.
4. **Two-sample t-test.** Last band. The samples have sizes n1 and n2. The answer is n1 + n2 − 2.
