import random

import input_processing

_TRIPLES = (
    (3, 4, 5),
    (5, 12, 13),
    (6, 8, 10),
    (7, 24, 25),
    (8, 15, 17),
    (9, 12, 15),
    (9, 40, 41),
    (12, 16, 20),
    (12, 35, 37),
    (20, 21, 29),
)


def _spec(kind, prompt, params):
    return {'kind': kind, 'prompt': prompt, 'params': tuple(params)}


def _complex_text(real, imag):
    if imag == 0:
        return str(real)
    imag_text = 'i' if abs(imag) == 1 else f'{abs(imag)}i'
    if real == 0:
        return f'-{imag_text}' if imag < 0 else imag_text
    if imag < 0:
        return f'{real} - {imag_text}'
    return f'{real} + {imag_text}'


def _degrees(rng):
    count = rng.randint(3, 6)
    degrees = [0] * count
    for left in range(count):
        for right in range(left + 1, count):
            if rng.randint(0, 1):
                degrees[left] += 1
                degrees[right] += 1
    return degrees


def _list_and(values):
    if len(values) <= 1:
        return str(values[0]) if values else ''
    if len(values) == 2:
        return f'{values[0]} and {values[1]}'
    return f"{', '.join(str(value) for value in values[:-1])}, and {values[-1]}"


def _fact(rng):
    n = rng.randint(3, 8)
    return _spec('fact', f'Factorial. What is {n}!?', (n,))


def _npr(rng):
    n = rng.randint(4, 9)
    k = rng.randint(2, min(4, n))
    return _spec('npr', f'Permutations. How many ordered arrangements of {k} items can you make from {n}?', (n, k))


def _ncr(rng):
    n = rng.randint(5, 12)
    k = rng.randint(2, min(5, n - 1))
    return _spec('ncr', f'Combinations. How many ways can you choose {k} items from {n}?', (n, k))


def _pigeon(rng):
    at_least = rng.randint(2, 6)
    holes = rng.randint(2, 9)
    return _spec(
        'pigeon',
        f'Pigeonhole. What is the smallest number of pigeons that guarantees at least {at_least} share one of {holes} holes?',
        (at_least, holes),
    )


def _union(rng):
    left = rng.randint(4, 18)
    right = rng.randint(4, 18)
    both = rng.randint(0, min(left, right))
    return _spec(
        'union',
        f'Set union. |A| = {left}, |B| = {right}, and |A and B| = {both}. What is |A or B|?',
        (left, right, both),
    )


def _diff(rng):
    left = rng.randint(5, 20)
    both = rng.randint(0, left)
    return _spec(
        'diff',
        f'Set difference. |A| = {left} and |A and B| = {both}. How many elements are in A but not in B?',
        (left, both),
    )


def _power(rng):
    n = rng.randint(2, 8)
    return _spec('power', f'Power set. A set has {n} elements. How many subsets does it have?', (n,))


def _complete(rng):
    n = rng.randint(3, 12)
    return _spec('complete', f'Complete graph. How many edges does the complete graph on {n} vertices have?', (n,))


def _handshake(rng):
    degrees = _degrees(rng)
    return _spec(
        'handshake',
        f'Handshaking. The vertex degrees are {_list_and(degrees)}. How many edges does the graph have?',
        degrees,
    )


def _modsum(rng):
    modulus = rng.randint(2, 12)
    left = rng.randint(0, 30)
    right = rng.randint(0, 30)
    return _spec('modsum', f'Mod sum. What is ({left} + {right}) mod {modulus}?', (left, right, modulus))


def _modprod(rng):
    modulus = rng.randint(2, 12)
    left = rng.randint(0, 20)
    right = rng.randint(0, 20)
    return _spec('modprod', f'Mod product. What is ({left} * {right}) mod {modulus}?', (left, right, modulus))


def _band(rng):
    left = rng.randint(0, 1)
    right = rng.randint(0, 1)
    return _spec('band', f'Boolean AND. p = {left} and q = {right}. What is p AND q, as 1 or 0?', (left, right))


def _bor(rng):
    left = rng.randint(0, 1)
    right = rng.randint(0, 1)
    return _spec('bor', f'Boolean OR. p = {left} and q = {right}. What is p OR q, as 1 or 0?', (left, right))


def _bnot(rng):
    value = rng.randint(0, 1)
    return _spec('bnot', f'Boolean NOT. p = {value}. What is NOT p, as 1 or 0?', (value,))


def _ratio(rng):
    small = rng.randint(1, 6)
    times = rng.randint(2, 6)
    large = small * times
    return _spec(
        'ratio',
        f'Curvature ratio. Circle A has radius {small} and circle B has radius {large}. The curvature of A is how many times the curvature of B?',
        (small, large),
    )


def _radius(rng):
    radius = rng.randint(2, 12)
    return _spec(
        'radius',
        f'Osculating radius. A plane curve has curvature 1/{radius}. What is the radius of the osculating circle?',
        (radius,),
    )


def _speed(rng):
    a, b, _hypot = rng.choice(_TRIPLES)
    if rng.randint(0, 1):
        a, b = b, a
    if rng.randint(0, 1):
        a = -a
    if rng.randint(0, 1):
        b = -b
    return _spec('speed', f'Speed. A curve has velocity ({a}, {b}). What is its speed?', (a, b))


def _normal(rng):
    a = b = 0
    while a == 0 and b == 0:
        a = rng.randint(-8, 8)
        b = rng.randint(-8, 8)
    return _spec(
        'normal',
        f'Normal. The tangent vector is ({a}, {b}). Rotating it 90 degrees counterclockwise gives the normal. What is the x-component of that normal?',
        (a, b),
    )


def _deriv(rng):
    kappa = rng.randint(1, 6)
    nx, ny = rng.choice(((1, 0), (-1, 0), (0, 1), (0, -1)))
    return _spec(
        'deriv',
        f'Curvature derivative. Curvature kappa is {kappa} and the unit normal is ({nx}, {ny}). What is the y-component of dT/ds?',
        (kappa, nx, ny),
    )


def _constant(kind, prompt):
    return _spec(kind, prompt, (0,))


def _torsion(_rng):
    return _constant('torsion', 'Torsion. A plane curve lies in the xy-plane. What is its torsion?')


def _dot(_rng):
    return _constant('dot', 'Frenet dot. The unit tangent and unit normal have what dot product?')


def _unit(_rng):
    return _constant('unit', 'Unit tangent. What is the length of the unit tangent T?')


def _frame(_rng):
    return _constant('frame', 'Frenet count. How many vectors are in the Frenet frame of a plane curve?')


def _parts(rng):
    return tuple(rng.randint(-8, 8) for _ in range(4))


def _sumre(rng):
    a, b, c, d = _parts(rng)
    return _spec(
        'sumre',
        f'Sum real. What is the real part of ({_complex_text(a, b)}) + ({_complex_text(c, d)})?',
        (a, b, c, d),
    )


def _sumim(rng):
    a, b, c, d = _parts(rng)
    return _spec(
        'sumim',
        f'Sum imag. What is the imaginary part of ({_complex_text(a, b)}) + ({_complex_text(c, d)})?',
        (a, b, c, d),
    )


def _conj(rng):
    real = rng.randint(-8, 8)
    imag = rng.randint(-9, 9)
    return _spec(
        'conj',
        f'Conjugate. What is the imaginary part of the conjugate of {_complex_text(real, imag)}?',
        (real, imag),
    )


def _modulus(rng):
    a, b, _hypot = rng.choice(_TRIPLES)
    if rng.randint(0, 1):
        a = -a
    if rng.randint(0, 1):
        b = -b
    return _spec('modulus', f'Modulus. What is the modulus of {_complex_text(a, b)}?', (a, b))


def _modsq(rng):
    real = rng.randint(-8, 8)
    imag = rng.randint(-8, 8)
    if real == 0 and imag == 0:
        real = 1
    return _spec(
        'modsq',
        f'Modulus squared. What is the square of the modulus of {_complex_text(real, imag)}?',
        (real, imag),
    )


def _prodre(rng):
    a, b, c, d = _parts(rng)
    return _spec(
        'prodre',
        f'Product real. What is the real part of ({_complex_text(a, b)})({_complex_text(c, d)})?',
        (a, b, c, d),
    )


def _prodim(rng):
    a, b, c, d = _parts(rng)
    return _spec(
        'prodim',
        f'Product imag. What is the imaginary part of ({_complex_text(a, b)})({_complex_text(c, d)})?',
        (a, b, c, d),
    )


def _demoivre(rng):
    radius = rng.randint(2, 6)
    power = rng.randint(2, 6)
    return _spec(
        'demoivre',
        f'De Moivre. A complex number has modulus {radius}. What is the modulus of its power {power}?',
        (radius, power),
    )


def _powre(rng):
    power = rng.randint(1, 12)
    return _spec('powre', f'Power real. What is the real part of (1 + i) to the power {power}?', (power,))


def _cauchy(_rng):
    return _spec(
        'cauchy',
        'Cauchy. A function is analytic inside and on a simple closed curve. What is the contour integral?',
        (0,),
    )


def _nf_gcd(left, right):
    a, b = abs(left), abs(right)
    while b:
        a, b = b, a % b
    return a or 1


def _nf_repeat(rng):
    whole = rng.randint(0, 4)
    digit = rng.randint(1, 9)
    shown = f'{whole}.{digit}' if whole else f'0.{digit}'
    return _spec(
        'repeat',
        f'Repeating. {shown} with {digit} repeating equals what simplified fraction? Enter the numerator.',
        (whole, digit),
    )


def _nf_count(rng):
    number = rng.randint(8, 40)
    return _spec('count', f'Factors. How many positive factors does {number} have?', (number,))


def _nf_pair(rng):
    factor = rng.randint(2, 12)
    left_mul = rng.randint(2, 9)
    right_mul = rng.randint(2, 9)
    for _ in range(8):
        if _nf_gcd(left_mul, right_mul) == 1:
            break
        right_mul = rng.randint(2, 12)
    else:
        right_mul = 1
    return factor * left_mul, factor * right_mul


def _nf_gcf(rng):
    left, right = _nf_pair(rng)
    return _spec('gcf', f'GCF. What is the greatest common factor of {left} and {right}?', (left, right))


def _nf_lcm(rng):
    left, right = _nf_pair(rng)
    return _spec('lcm', f'LCM. What is the least common multiple of {left} and {right}?', (left, right))


def _winding(rng):
    times = rng.randint(1, 4)
    inside = rng.randint(0, 1)
    place = 'inside' if inside else 'outside'
    prompt = (
        f'Winding. A closed curve winds counterclockwise {times} times around the origin. '
        f'Point p lies {place} the curve. What is the winding number about p?'
    )
    return _spec('winding', prompt, (inside, times))


_BANDS = {
    'comb': {
        1: (_fact, _npr),
        2: (_ncr,),
        3: (_pigeon,),
    },
    'disc': {
        1: (_union, _diff, _power),
        2: (_complete, _handshake),
        3: (_modsum, _modprod, _band, _bor, _bnot),
    },
    'dgeo': {
        1: (_ratio, _radius),
        2: (_speed, _normal),
        3: (_deriv, _torsion, _dot, _unit, _frame),
    },
    'cplx': {
        1: (_sumre, _sumim, _conj, _modulus),
        2: (_modsq, _prodre, _prodim),
        3: (_demoivre, _powre, _cauchy, _winding),
    },
    'nfnd': {
        1: (_nf_repeat,),
        2: (_nf_count,),
        3: (_nf_gcf, _nf_lcm),
    },
}


def make_spec(op, tier, rng=None):
    """Build one advanced problem. tier is 1, 2, or 3. rng needs randint and choice."""
    if rng is None:
        rng = random
    try:
        tier = int(tier)
    except (TypeError, ValueError):
        raise ValueError(f'tier must be 1, 2, or 3, not {tier!r}')
    bands = _BANDS.get(op)
    if bands is None or tier not in bands:
        raise ValueError(f'unknown subject {op!r} tier {tier}')
    spec = rng.choice(bands[tier])(rng)
    spec['op'] = op
    spec['tier'] = tier
    spec['given'] = spec['params']
    spec['answer'] = input_processing.subject_answer(op, spec['kind'], spec['params'])
    return spec


class ProblemGenerator:
    
    def __init__(self, game_instance, op):
        
        self.game_instance = game_instance
        self.op = op

    def num_gen(self, num_digit=None, numer_digit=None, denom_digit=None):
            
        import random as rnd
        
        if num_digit==None:
            
            num2 = rnd.randint(1,10**denom_digit)
            
            num1=10**100
            
            while num1/(10**numer_digit) > 1:
                
                num1 = num2*rnd.randint(1,10**(numer_digit-denom_digit+1))
        
        else:
            # generate the random numbers
            num1 = rnd.randint(1,10**num_digit-1)
            num2 = rnd.randint(1,10**num_digit-1)
        
        return num1, num2

    def make_spec(self, tier, rng=None):
        return make_spec(self.op, tier, rng)

    def get_usr_answer(self, num1, num2, ans, prompt=None):

        if prompt:
            usr_in = input(f'\nHey! Can you solve this? \n \n{prompt}\n')
        else:
            right_justify = max(len(str(num1)),len(str(num2)))

            usr_in = input(f'\nHey! Can you solve this? \n \n  {num1:>{right_justify}}\n'
                           f'{self.game_instance.op_dict[self.op][2]} {num2:>{right_justify}}\n'
                           + (2+right_justify)*'-'+'\n')
        
        try:
            usr_in = int(usr_in)
            
        
            if usr_in == ans:

                self.game_instance.update_score()
                return input_processing.answer_processing(num1, num2, ans, self.op,'C')

            else:

                self.game_instance.update_score(correct=False) 
                
                choice = input_processing.answer_processing(num1, num2, ans, self.op,'I')
                
                if choice == "try again":

                    return self.get_usr_answer(num1, num2, ans, prompt=prompt)

                else:
                    return choice

        except ValueError:

            print("\n\nPlease enter integer values only!")

        return self.get_usr_answer(num1, num2, ans, prompt=prompt)
