select school, count(*) as people
from candidate_education
group by school
order by school;