# scrivania.ps1 avvia|chiudi|icona|finestra <eseguibile, o numero del processo> : i comandi di Scrivania.cs
param([string]$che, [string]$arg)
Add-Type -Path (Join-Path $PSScriptRoot 'Scrivania.cs')
switch ($che) { 'avvia' { [Scrivania]::Avvia($arg) } 'chiudi' { [Scrivania]::Chiudi([uint32]$arg) } 'icona' { [Scrivania]::Icona([uint32]$arg) } 'finestra' { [Scrivania]::Finestra([uint32]$arg) } }
