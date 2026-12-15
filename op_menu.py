import problem_generator
import input_processing

class OpMenu:
    
    def __init__(self, game_instance, op):
        
        self.game_instance = game_instance
        self.op = op
        
        pass

    def op_menu_message(self):
    
        message = f'***Welcome to MathBlitz: {self.game_instance.op_dict[self.op][0]}***'
        print("\n\n" + message + " \n"+len(message)*"_"+"\n")

        info = self.game_instance.op_dict[self.op]
        if len(info) > 3:
            print(info[3])
            print()
            return
    
        if self.op != 'div':
              print(f"\nHow many digits would you like to practice {self.game_instance.op_dict[self.op][1]}?")

    def _ask_tier(self):

        raw = input("Enter difficulty tier 1 (easy), 2 (medium), or 3 (hard), or 'B' to return: ")

        if raw.lower() == 'b':
            return None

        while True:

            try:
                tier = int(raw)
            except ValueError:
                raw = input("Please enter 1, 2, or 3.\n")
                continue

            if tier in (1, 2, 3):
                return tier

            raw = input("Please enter 1, 2, or 3.\n")

    def _advanced_menu(self):

        op_loop = True

        while op_loop:

            self.op_menu_message()
            tier = self._ask_tier()

            if tier is None:
                op_loop = False
                break

            ProblemGenerator = problem_generator.ProblemGenerator(self.game_instance, self.op)
            op_solver = True

            while op_solver:

                spec = ProblemGenerator.make_spec(tier)
                ans = input_processing.calculate_answer(
                    0, 0, self.op, kind=spec['kind'], params=spec['params'])
                op_solver = ProblemGenerator.get_usr_answer(0, 0, ans, prompt=spec['prompt'])

    def op_menu(self):

        if self.op in ('comb', 'disc', 'dgeo', 'cplx', 'nfnd'):
            self._advanced_menu()
            return
        
        op_loop = True
        
        while op_loop:
    
            self.op_menu_message()
            
            if self.op == 'div':
    
                numer_digit = input("Please enter 2 or greater for the"
                                    " number of digits of the dividend"
                            " (or enter 'B' to return to the menu) ")
                
                if numer_digit.lower() == 'b':
                    op_loop = False
                    break
                
                while type(numer_digit) != int:
                    
                    try:
                        numer_digit = int(numer_digit)
                        
                        if numer_digit < 2:
                            numer_digit=input("Please enter a positive integer 2 or greater!\n")
                        
                    except ValueError:
                        numer_digit = input("Please enter only a positive integer!\n")
                
                
                    
                denom_digit = input("How many digits would you like the divisor to be? ")
                
                while type(denom_digit) != int:
                    
                    try:
                        denom_digit = int(denom_digit)
                        
                        if denom_digit > numer_digit:
                            
                            denom_digit=input(f"Please enter a positive integer {numer_digit} or "
                                              "less!\n")
    
                    except ValueError:
                        denom_digit = input("Please enter only a positive integer!\n")
                
                
            else: 
                
                num_digit = input("(Enter a positive integer, or 'B' to return to the menu): ")
            
                if num_digit.lower() == 'b':
                    
                    op_loop = False
                    break
                
                while type(num_digit) != int:
                    
                        try:
                            num_digit = int(num_digit)
                            
                        except ValueError:
                            num_digit = input("Please enter only a positive integer!\n")
            
    
            
            # Initialize for inner while loop
            op_solver = True
            
            ProblemGenerator = problem_generator.ProblemGenerator(self.game_instance, self.op)
            
            
    
            while op_solver:
                
                if self.op == 'div': 
                    num1, num2 = ProblemGenerator.num_gen(numer_digit=numer_digit, denom_digit=denom_digit)
                    ans = num1/num2
                    
                else:
                    
                    num1, num2 = ProblemGenerator.num_gen(num_digit=num_digit)
    
                    ans = input_processing.calculate_answer(num1, num2, self.op)
                    
                op_solver = ProblemGenerator.get_usr_answer(num1, num2, ans)