
def factorial(n):
    value = 1
    for i in range(2, n + 1):
        value *= i
    return value


def permutations(n, k):
    value = 1
    for i in range(k):
        value *= n - i
    return value


def combinations(n, k):
    if k < 0 or k > n:
        return 0
    small = min(k, n - k)
    value = 1
    for i in range(1, small + 1):
        value = (value * (n - small + i)) // i
    return value


def _gcd_pair(left, right):
    a, b = abs(left), abs(right)
    while b:
        a, b = b, a % b
    return a or 1


def subject_answer(op, kind, params):
    """Integer answer for an advanced subject. params matches make_spec."""
    p = tuple(params or ())

    if op == 'comb':
        if kind == 'fact':
            return factorial(p[0])
        if kind == 'npr':
            return permutations(p[0], p[1])
        if kind == 'ncr':
            return combinations(p[0], p[1])
        if kind == 'pigeon':
            return (p[0] - 1) * p[1] + 1

    elif op == 'disc':
        if kind == 'union':
            return p[0] + p[1] - p[2]
        if kind == 'diff':
            return p[0] - p[1]
        if kind == 'power':
            return 2 ** p[0]
        if kind == 'complete':
            return p[0] * (p[0] - 1) // 2
        if kind == 'handshake':
            return sum(p) // 2
        if kind == 'modsum':
            return (p[0] + p[1]) % p[2]
        if kind == 'modprod':
            return (p[0] * p[1]) % p[2]
        if kind == 'band':
            return p[0] & p[1]
        if kind == 'bor':
            return p[0] | p[1]
        if kind == 'bnot':
            return 1 - p[0]

    elif op == 'dgeo':
        if kind == 'ratio':
            return p[1] // p[0]
        if kind == 'radius':
            return p[0]
        if kind == 'speed':
            return int(round((p[0] ** 2 + p[1] ** 2) ** 0.5))
        if kind == 'normal':
            return -p[1]
        if kind == 'deriv':
            return p[0] * p[2]
        if kind == 'torsion':
            return 0
        if kind == 'dot':
            return 0
        if kind == 'unit':
            return 1
        if kind == 'frame':
            return 2

    elif op == 'cplx':
        if kind == 'sumre':
            return p[0] + p[2]
        if kind == 'sumim':
            return p[1] + p[3]
        if kind == 'conj':
            return -p[1]
        if kind == 'modulus':
            return int(round((p[0] ** 2 + p[1] ** 2) ** 0.5))
        if kind == 'modsq':
            return p[0] ** 2 + p[1] ** 2
        if kind == 'prodre':
            return p[0] * p[2] - p[1] * p[3]
        if kind == 'prodim':
            return p[0] * p[3] + p[1] * p[2]
        if kind == 'demoivre':
            return p[0] ** p[1]
        if kind == 'powre':
            real, imag = 1, 0
            for _ in range(p[0]):
                real, imag = real - imag, real + imag
            return real
        if kind == 'cauchy':
            return 0
        if kind == 'winding':
            return p[0] * p[1]

    elif op == 'nfnd':
        if kind == 'repeat':
            numerator = p[0] * 9 + p[1]
            divisor = 9
            shared = _gcd_pair(numerator, divisor)
            return numerator // shared
        if kind == 'count':
            number = p[0]
            total = 0
            factor = 1
            while factor * factor <= number:
                if number % factor == 0:
                    total += 1 if factor * factor == number else 2
                factor += 1
            return total
        if kind == 'gcf':
            return _gcd_pair(p[0], p[1])
        if kind == 'lcm':
            shared = _gcd_pair(p[0], p[1])
            return p[0] // shared * p[1]

    raise ValueError(f'Unknown subject question {op} {kind}')


def calculate_answer(num1, num2, op, kind=None, params=None):

        if op == 'add':
            ans = num1+num2

        elif op == 'sub':
            ans = num1-num2

        elif op == 'mult':
            ans = num1*num2

        elif op in ('comb', 'disc', 'dgeo', 'cplx', 'nfnd'):
            ans = subject_answer(op, kind, params if params is not None else (num1, num2))

        return ans
   


def answer_processing(num1, num2, ans, op, flag):
    
    if flag == 'C':
        
        usr_in = input("\nCongratulations! Enter 'B' to return to the previous menu, or enter any other key to try another problem: ")
        
    else:
        
        usr_in = input("\nOooof! Not quite. Enter 'B' to return to the previous menu, or enter any other key to try again: ")

    
    if usr_in.lower() == 'b':

        return False

    elif flag == 'C':

        return True 

    else:
        return "try again"