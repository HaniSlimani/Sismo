{# Entre 2016 et 2018, une partie des annonces est mal encodée : « procÃ©dure » au lieu de « procédure ». #}
{% macro reparer(colonne) %}
{%- set paires = [('Ã©', 'é'), ('Ã¨', 'è'), ('Ãª', 'ê'), ('Ã§', 'ç'), ('Ã´', 'ô'), ('Ã®', 'î'), ('Ã»', 'û'), ('Ã ', 'à'), ('Ã ', 'à')] -%}
{%- set ns = namespace(sql=colonne) -%}
{%- for abime, juste in paires -%}{%- set ns.sql = "replace(" ~ ns.sql ~ ", '" ~ abime ~ "', '" ~ juste ~ "')" -%}{%- endfor -%}
{{ ns.sql }}
{%- endmacro %}
