from pydantic import BaseModel, Field, field_validator, model_validator
from typing import Literal, Annotated


class UserInput(BaseModel):
    person_age : Annotated[int, Field(ge=18, le= 100, description="Age must be between 18 and 100")]
    person_income : Annotated[float, Field(gt=0, description="Income of the Person")]
    person_home_ownership : Annotated[Literal['RENT', 'OWN', 'MORTGAGE', 'OTHER'], Field(description = "Home Ownership Status")]
    person_emp_length : Annotated[float, Field(ge=0, le=60, description="Employment Length in Years must not exceed 60")]
    loan_intent :Annotated[Literal['PERSONAL', 'EDUCATION', 'MEDICAL', 'VENTURE', 'HOMEIMPROVEMENT', 'DEBTCONSOLIDATION'], Field(description = "Loan Intent")]
    loan_grade : Annotated[Literal['A', 'B', 'C', 'D', 'E', 'F', 'G'], Field(description = "Loan Grade")]
    loan_amnt : Annotated[float, Field(gt=0, description = "Loan Amount")]
    loan_int_rate : Annotated[float, Field(gt=0, description = "Loan Interest Rate")]
    cb_person_default_on_file : Annotated[Literal['Y', 'N'], Field(description = "Default on File")]
    cb_person_cred_hist_length : Annotated[float, Field(ge=0, description =  "Credit History Length in Years")]

    # this field validator will convert the string values to uppercase and string in whitespace in the input data before validation.
    @field_validator('person_home_ownership', 'loan_intent', 'loan_grade', 'cb_person_default_on_file', mode = 'before')
    @classmethod
    def validate_strings(cls, v):
        if isinstance(v, str):
            return v.strip().upper()
        return v


    @model_validator(mode = 'after')
    def validate_logic(self):
        if self.person_emp_length > (self.person_age - 14):
            raise ValueError(f"Employment length {self.person_emp_length} is not real for age {self.person_age}")

        if self.cb_person_cred_hist_length > (self.person_age - 16):
            raise ValueError(f"Credit history length {self. cb_person_cred_hist_length} cannot exceeds adult years {self.person_age}")

        if self.loan_amnt > self.person_income:
            raise ValueError("Loan amount cannot be more than income")    
        return self
