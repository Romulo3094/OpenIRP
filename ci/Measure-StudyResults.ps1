[CmdletBinding()]
param([Parameter(Mandatory)][string]$InputCsv,[Parameter(Mandatory)][string]$OutputJson)
$ErrorActionPreference='Stop'
if(Test-Path -LiteralPath $OutputJson){throw 'El archivo de salida ya existe; se conserva.'}
$rows=@(Import-Csv -LiteralPath $InputCsv)
if(!$rows.Count){throw 'No hay ejecuciones evaluadas. No se generan resultados inventados.'}
$seen=[Collections.Generic.HashSet[string]]::new();$results=@()
foreach($row in $rows){
 if(!$seen.Add($row.RunId) -or $row.RunId -notmatch '^[A-Za-z0-9_-]{1,60}$' -or $row.Participant -notmatch '^P[0-9]{3,5}$' -or $row.Scenario -notin 'Phishing','CompromisoCuenta','Ransomware' -or $row.Condition -notin 'Base','Asistida','Adaptada'){throw 'Identificador, participante, escenario o condición inválido.'}
 if($row.StartUtc -notmatch '^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,7})?(?:Z|\+00:00)$' -or $row.EndUtc -notmatch '^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,7})?(?:Z|\+00:00)$'){throw 'Usa fechas ISO 8601 UTC.'}
 $start=[DateTimeOffset]::Parse($row.StartUtc,[Globalization.CultureInfo]::InvariantCulture)
 $end=[DateTimeOffset]::Parse($row.EndUtc,[Globalization.CultureInfo]::InvariantCulture)
 if($start.Offset -ne [TimeSpan]::Zero -or $end.Offset -ne [TimeSpan]::Zero -or $end -lt $start){throw 'Tiempos UTC inválidos.'}
 $weights=@{Correctness=30;Completeness=25;Safety=25;Traceability=10;Usability=10};$score=0
 foreach($key in $weights.Keys){$grade=0;if(![int]::TryParse($row.$key,[ref]$grade) -or $grade -lt 0 -or $grade -gt 4){throw "Puntuación inválida en $key"};$score+=$weights[$key]*$grade/4.0}
 if($row.CriticalError -notin 'true','false'){throw 'CriticalError debe ser true o false.'}
 $results+=@{runId=$row.RunId;participant=$row.Participant;scenario=$row.Scenario;condition=$row.Condition;elapsedSeconds=($end-$start).TotalSeconds;score=$score;safeRun=($row.CriticalError -eq 'false')}
}
$summary=@()
foreach($group in ($results|Group-Object condition)){
 $times=@($group.Group.elapsedSeconds|Sort-Object);$middle=[int][Math]::Floor($times.Count/2);$median=if($times.Count%2){$times[$middle]}else{($times[$middle-1]+$times[$middle])/2}
 $summary+=@{condition=$group.Name;count=$group.Count;medianElapsedSeconds=$median;meanScore=($group.Group.score|Measure-Object -Average).Average;criticalErrors=@($group.Group|Where-Object {!$_.safeRun}).Count}
}
@{schemaVersion='openirp-study-results-v1';descriptiveOnly=$true;causalConclusion=$false;results=$results;summary=$summary}|ConvertTo-Json -Depth 8|Set-Content -LiteralPath $OutputJson -Encoding utf8
