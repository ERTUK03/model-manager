
# Model Manager

[![CI](https://github.com/ERTUK03/model-manager/actions/workflows/ci.yml/badge.svg)](https://github.com/ERTUK03/model-manager/actions/workflows/ci.yml)

Aplikacja webowa do zarządzania katalogiem modeli uczenia maszynowego. Zalogowani użytkownicy przeglądają, wyszukują i filtrują modele oraz pobierają ich pliki. Administrator dodaje, edytuje i usuwa modele, wgrywa pliki, a każda zmiana trafia do historii. Aplikacja działa w chmurze Microsoft Azure i jest wdrażana automatycznie po każdym scaleniu kodu do `main`. 

## Wersja produkcyjna (Live)

| Element | Adres |
|---|---|
| **Aplikacja (Live URL)** | https://ca-frontend.calmsmoke-34613133.swedencentral.azurecontainerapps.io |
| Dokumentacja API (Swagger) | _adres aplikacji_`/api/docs` |
| Stan i wersja back-endu | _adres aplikacji_`/api/health` |
| Wersja front-endu | _adres aplikacji_`/version.json` |

## Autorzy i role

| Autor | GitHub | Rola w zespole i zakres |
|---|---|---|
| Bartosz Sokołowski | [@ERTUK03](https://github.com/ERTUK03) | Wszystko |

Role użytkowników w aplikacji:

| Rola | Uprawnienia |
|---|---|
| `user` | przeglądanie, wyszukiwanie i filtrowanie modeli, historia pojedynczego modelu, pobieranie plików. Rola nadawana przy rejestracji |
| `admin` | wszystko, co `user`, oraz dodawanie, edycja i usuwanie modeli i plików oraz dziennik zmian wszystkich modeli. Konto tworzy skrypt z danych w zmiennych środowiskowych, rejestracja nie daje tej roli |

## Stos technologiczny

| Obszar | Technologie |
|---|---|
| Front-end | React 18, Vite, React Router, React Hook Form, Zod, Vitest |
| Back-end | Python 3.12, FastAPI, Pydantic, SQLAlchemy, Alembic, Uvicorn |
| Baza danych | PostgreSQL 16 (lokalnie także SQLite w testach) |
| Uwierzytelnianie | JWT (PyJWT), hashowanie haseł Argon2id (pwdlib) |
| Pliki modeli | Azure Blob Storage (pobieranie przez krótko ważny podpis SAS), lokalnie emulator Azurite |
| Chmura | Azure Container Apps, Container Registry, PostgreSQL Flexible Server, Blob Storage, Log Analytics, Application Insights, tożsamości zarządzane |
| Kontenery i serwer | Docker, nginx |
| CI/CD | GitHub Actions, logowanie do Azure przez OIDC (bez haseł w sekretach) |
| Testy | pytest, Vitest, Playwright (API i E2E) |
| Bezpieczeństwo kodu | Gitleaks, pip-audit, npm audit, Dependabot |


## Architektura

Aplikacja ma trzy warstwy: **Web** (front-end), **App** (back-end API) i **DB** (PostgreSQL). Subskrypcja studencka pozwala na jedno środowisko Container Apps na region, więc Web i App działają w jednym środowisku w podsieci `snet-web`. Rozdziela je ingress: front-end ma ingress zewnętrzny (jedyny publiczny punkt wejścia), a back-end wewnętrzny, bez trasy z Internetu. Baza leży w osobnej, prywatnej podsieci.

```mermaid
flowchart LR
    U["Użytkownik<br/>(przeglądarka)"]
    subgraph GH["GitHub"]
        REPO["Repozytorium<br/>i GitHub Actions"]
    end
    subgraph AZ["Microsoft Azure: jedna grupa zasobów"]
        ACR["Container Registry<br/>(obrazy)"]
        subgraph VNET["Sieć wirtualna 10.0.0.0/16"]
            subgraph WEB["snet-web: środowisko Container Apps"]
                FE["Front-end<br/>nginx + React<br/>ingress publiczny, HTTPS"]
                BE["Back-end<br/>FastAPI<br/>ingress wewnętrzny"]
            end
            subgraph APPSN["snet-app: zarezerwowana"]
                RES["bez zasobów"]
            end
            subgraph DBSN["snet-db: prywatna"]
                PG[("PostgreSQL<br/>Flexible Server")]
            end
        end
        ST["Blob Storage<br/>(pliki modeli)"]
        MON["Log Analytics<br/>i Application Insights"]
    end
    U -->|"HTTPS 443"| FE
    FE -->|"/api, HTTP w środowisku"| BE
    BE -->|"5432, TLS"| PG
    BE -->|"HTTPS, tożsamość zarządzana"| ST
    U -.->|"pobranie pliku (SAS)"| ST
    REPO -->|"push na main: CI, potem CD (OIDC)"| ACR
    ACR -->|"obrazy"| FE
    ACR -->|"obrazy"| BE
    FE -.->|"logi"| MON
    BE -.->|"logi i telemetria"| MON
```

Wdrażanie:

```mermaid
flowchart LR
    PUSH["Push na main"] --> CI["CI: testy, E2E, skanery,<br/>budowanie obrazów"]
    CI -->|"sukces"| CD["CD: obrazy z tagiem<br/>równym commitowi"]
    CD -->|"OIDC, bez haseł"| ACR["Container Registry"]
    ACR --> BE["Wdrożenie back-endu<br/>(migracje przy starcie)"]
    BE --> FE["Wdrożenie front-endu"]
    FE --> HC["Healthcheck: publiczny adres<br/>zwraca wdrożony commit"]
```

| Warstwa | Komponenty | Odpowiedzialność |
|---|---|---|
| Web | React, nginx | interfejs, walidacja po stronie klienta, proxy `/api`, nagłówki bezpieczeństwa |
| App | FastAPI: routers, services, repositories | REST API, uwierzytelnianie i uprawnienia, logika, dostęp do danych |
| DB | PostgreSQL, Blob Storage | rekordy modeli, konta, historia zmian oraz pliki modeli |

## Dokumentacja API

Pełny opis (pola, reguły walidacji, przykłady): [docs/api.md](docs/api.md). Interaktywna wersja: `/api/docs`. Ścieżki mają prefiks `/api`, dane są w formacie JSON, a chronione endpointy wymagają nagłówka `Authorization: Bearer <token>` (token zwraca logowanie).

| Metoda | Ścieżka | Autoryzacja | Sukces | Możliwe błędy |
|---|---|---|---|---|
| `GET` | `/api/health` | brak | 200 | |
| `GET` | `/api/health/ready` | brak | 200 | 503 (baza niedostępna) |
| `POST` | `/api/auth/register` | brak | 201 | 400, 409 |
| `POST` | `/api/auth/login` | brak | 200 | 400, 401 |
| `GET` | `/api/auth/me` | zalogowany | 200 | 401 |
| `GET` | `/api/models` | zalogowany | 200 | 400, 401 |
| `GET` | `/api/models/{id}` | zalogowany | 200 | 400, 401, 404 |
| `POST` | `/api/models` | admin | 201 | 400, 401, 403 |
| `PUT` | `/api/models/{id}` | admin | 200 | 400, 401, 403, 404 |
| `DELETE` | `/api/models/{id}` | admin | 204 | 401, 403, 404 |
| `GET` | `/api/models/{id}/history` | zalogowany | 200 | 401, 404 |
| `POST` | `/api/models/{id}/file` | admin | 200 | 400, 401, 403, 404, 413, 502, 503 |
| `DELETE` | `/api/models/{id}/file` | admin | 200 | 401, 403, 404 |
| `GET` | `/api/models/{id}/download` | zalogowany | 200 | 401, 404, 502 |
| `GET` | `/api/history` | admin | 200 | 400, 401, 403 |

Lista modeli przyjmuje parametry `search`, `framework`, `status`, `sort`, `order`, `page` i `page_size` i zwraca stronę wyników (`items`, `total`, `page`, `page_size`, `pages`).

| Kod | Znaczenie |
|---|---|
| 400 | nieprawidłowe dane (w odpowiedzi lista błędów pól) |
| 401 | brak lub nieprawidłowy token, złe dane logowania |
| 403 | brak uprawnień (np. zwykły użytkownik próbuje zapisać dane) |
| 404 | nie znaleziono modelu lub pliku |
| 409 | konflikt (zajęty adres e-mail) |
| 413 | plik za duży |
| 500, 502, 503 | błąd serwera, błąd magazynu plików, usługa niedostępna |

## Szybki start lokalny

Wymagania: Git, Python 3.12, Node.js 22.12 lub nowszy, Docker Desktop. Polecenia dla PowerShella.

```powershell
git clone https://github.com/ERTUK03/model-manager.git
cd model-manager

# 1. Baza PostgreSQL i emulator magazynu plików (Docker)
cd backend
Copy-Item .env.example .env          # uzupełnij hasła, JWT_SECRET i dane administratora
docker compose -f docker-compose.dev.yml up -d

# 2. Back-end: http://localhost:8000/api/docs
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
alembic upgrade head                 # tworzy tabele
python -m scripts.create_admin       # konto administratora z ADMIN_EMAIL i ADMIN_PASSWORD
uvicorn app.main:app --reload

# 3. Front-end (nowe okno terminala): http://localhost:5173
cd frontend
Copy-Item .env.example .env.local    # ustaw DEV_PROXY_TARGET=http://localhost:8000
npm install
npm run dev
```

Testy: `cd backend && pytest`, `cd frontend && npm test` oraz testy API i E2E w przeglądarce: `cd e2e && npm install && npx playwright install chromium && npm test` .

## Konfiguracja

Cała konfiguracja pochodzi ze zmiennych środowiskowych. Wzory są w plikach `.env.example` (`backend/.env.example`, `frontend/.env.example`, `config/.env.example`).

| Zmienna | Opis |
|---|---|
| `DATABASE_URL` | connection string do bazy (wymagana, bez niej aplikacja się nie uruchomi) |
| `JWT_SECRET` | sekret tokenów JWT (wymagany, min. 32 znaki) |
| `JWT_EXPIRE_MINUTES` | ważność tokenu, domyślnie 60 |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | dane pierwszego administratora (tylko dla `scripts.create_admin`) |
| `STORAGE_CONNECTION_STRING` | magazyn plików lokalnie: `UseDevelopmentStorage=true` (emulator). W Azure puste |
| `STORAGE_ACCOUNT_URL`, `STORAGE_CONTAINER` | magazyn w Azure (tożsamość zarządzana, bez kluczy), nazwa kontenera |
| `MAX_UPLOAD_MB`, `DOWNLOAD_URL_EXPIRE_SECONDS` | limit pliku (domyślnie 200 MB) i ważność adresu pobierania (300 s) |
| `CORS_ORIGINS` | dozwolone źródła CORS (puste, gdy ruch idzie przez nginx) |
| `APP_ENV`, `APP_VERSION`, `LOG_LEVEL` | środowisko, wersja (skrót commita wpisywany podczas budowania) i poziom logów |
| `APPLICATIONINSIGHTS_CONNECTION_STRING` | włącza telemetrię w Application Insights (opcjonalna) |
| `VITE_API_URL`, `DEV_PROXY_TARGET` | front-end: adres API (domyślnie `/api`) i cel proxy w trybie deweloperskim |
| `BACKEND_URL` | kontener nginx: adres back-endu, do którego trafia ruch `/api` |

## Bezpieczeństwo sieci i szyfrowanie ruchu

Reguły zapory są opisane kodem (`config/azure/`) i sprawdzane automatycznie skryptem `04-verify-security.sh`.

**Ruch przychodzący (Inbound)**

| # | Warstwa | Źródło | Cel i port | Akcja | Gdzie wymuszone |
|---|---|---|---|---|---|
| W1 | Web | Internet | 443/TCP (HTTPS) | Allow | `nsg-web` (priorytet 100), ingress zewnętrzny |
| W2 | Web | Internet | 80/TCP | Allow, odpowiedź to przekierowanie na HTTPS | `nsg-web` (100), ingress (`allowInsecure=false`) |
| W3 | Web | Internet | 22, 3389 (SSH, RDP) | Deny | `nsg-web` (110) |
| W4 | Web | pozostały ruch z Internetu | dowolny | Deny | reguła domyślna `DenyAllInBound` |
| A1 | App | aplikacje środowiska (nginx front-endu) | ingress wewnętrzny, HTTP | Allow | ingress wewnętrzny Container Apps |
| A2 | App | Internet | dowolny | brak trasy | `ingress.external=false` |
| A3 | App | Internet | 22, 3389 | Deny | `nsg-web` (110), `nsg-app` (110) |
| D1 | DB | podsieć z back-endem `10.0.0.0/23` | 5432/TCP | Allow | `nsg-db` (100) |
| D2 | DB | Internet (0.0.0.0/0) i pozostałe podsieci | dowolny, w tym 5432 i 3306 | Deny | `nsg-db` (4000) |
| D3 | DB | Internet | 22, 3389 | Deny | `nsg-db` (110) |
| D4 | DB | cały Internet | publiczny punkt końcowy | brak | `publicNetworkAccess=Disabled` |

**Ruch wychodzący (Outbound).** Nie ma własnych reguł wychodzących: obowiązują domyślne reguły NSG, bo środowisko Container Apps i PostgreSQL potrzebują ruchu platformowego. Faktyczne połączenia:

| Warstwa | Cel | Port | Szyfrowanie |
|---|---|---|---|
| Web | back-end `ca-backend` (ingress wewnętrzny) | 80/TCP | HTTP wewnątrz środowiska |
| Web, App | Azure Container Registry | 443/TCP | TLS (tożsamość zarządzana) |
| App | PostgreSQL w `snet-db` | 5432/TCP | TLS (`sslmode=require`) |
| App | Azure Blob Storage | 443/TCP | TLS |
| App | Microsoft Entra ID (token tożsamości zarządzanej) | 443/TCP | TLS |
| DB | brak połączeń inicjowanych przez aplikację | | |

**Szyfrowanie.** Przeglądarka łączy się po HTTPS z certyfikatem zarządzanym przez Azure, żądania HTTP są przekierowywane na HTTPS, a nagłówek HSTS utrwala to w przeglądarce. Front-end dodatkowo wysyła `X-Content-Type-Options`, `X-Frame-Options` i `Referrer-Policy`. Pobieranie plików odbywa się po HTTPS adresem SAS ważnym 5 minut.

**Weryfikacja.** `config/azure/04-verify-security.sh` sprawdza reguły (z uwzględnieniem priorytetów), izolację bazy, ingress, HTTPS i certyfikat, przekierowanie, nagłówki i ustawienia magazynu, wypisując PASS lub FAIL. Ograniczenia: Web i App dzielą podsieć (ochronę API zapewnia ingress wewnętrzny), a ruch między nimi nie jest szyfrowany, ale nie opuszcza środowiska.

## Monitoring, logi i endpoint /health

| Endpoint | Co sprawdza | Odpowiedź |
|---|---|---|
| `GET /api/health` | czy proces działa i jaka wersja jest wdrożona | `200`, `{"status":"ok","version":"<skrót commita>"}` |
| `GET /api/health/ready` | czy działa połączenie z bazą (`SELECT 1`) i czas odpowiedzi bazy | `200` z `checks.database.latency_ms`, a przy awarii bazy `503` |
| `GET /healthz` (front-end) | czy działa nginx | `200 ok` |

Logi aplikacji to jedna linia JSON na żądanie (`request_id`, `method`, `route`, `status`, `duration_ms`) bez tokenów i parametrów zapytania. Trafiają do Log Analytics razem z logami serwera PostgreSQL, a Application Insights zbiera czas odpowiedzi, błędy i zapytania do bazy. Dashboard w portalu Azure pokazuje CPU, pamięć, liczbę żądań i czas odpowiedzi API, a miesięczny budżet ma alerty e-mail dla zespołu przy 50%, 80% i 100% wydatków oraz 100% prognozy. Konfigurację zakładają skrypty `config/azure/05-monitoring.sh` i `06-budget-alerts.sh`, a instrukcja z zapytaniami jest w [docs/deployment.md](docs/deployment.md) (krok H).

## Testy

| Warstwa | Narzędzie | Liczba | Uruchomienie |
|---|---|---|---|
| Jednostkowe i API w procesie | pytest (`backend/tests`) | 128 | `cd backend && pytest` |
| Jednostkowe front-endu | Vitest (`frontend/src`) | 42 | `cd frontend && npm test` |
| Testy API na działającej aplikacji | Playwright (`e2e/tests/api`) | 25 | `cd e2e && npm run test:api` |
| Scenariusze E2E w przeglądarce (bezgłowej) | Playwright (`e2e/tests/ui`) | 11 | `cd e2e && npm run test:ui` |

Testy Playwright same uruchamiają back-end z tymczasową bazą SQLite (nie dotykają Twojej bazy) oraz zbudowany front-end. Pierwsze uruchomienie: `cd e2e && npm install && npx playwright install chromium`, potem `npm test` i `npm run report` (raport HTML). Opcje: `npm run test:headed` (widoczna przeglądarka), `npm run test:debug`, `npx playwright test -g "nazwa"`.

**Wyniki w CI.** Job „Testy E2E i API (Playwright)” w `.github/workflows/ci.yml` uruchamia testy przy każdym pushu i Pull Requeście. Karta Summary przebiegu pokazuje tabelę wyników, a artefakty `playwright-report` (raport HTML) i `playwright-wyniki-testow` (zrzuty ekranu, wideo i ślady nieudanych testów) są przechowywane 14 dni. Nieudany test API pokazuje oczekiwaną i otrzymaną wartość, nieudany test interfejsu wskazuje krok, który zawiódł, ze zrzutem, wideo i śladem (`npx playwright show-trace trace.zip`). Test oznaczony „flaky” przeszedł dopiero w ponowieniu i warto zbadać niestabilność. Ręczne uruchomienie CI z opcją `demo_failure` pokazuje materiały z celowego błędu.

## CI/CD i wdrożenie

| Etap | Co robi |
|---|---|
| CI (`ci.yml`) | testy back-endu i front-endu, budowanie i uruchomienie obu obrazów Docker (w tym nagłówki nginx), testy API i E2E, skanowanie sekretów (Gitleaks) i zależności (`pip-audit`, `npm audit`) |
| Ochrona gałęzi `main` | scalanie tylko przez Pull Request z zielonymi kontrolami |
| CD (`cd.yml`) | po udanym CI na `main`: budowanie obrazów z tagiem równym commitowi, logowanie do Azure przez OIDC, wdrożenie back-endu (migracje bazy przy starcie kontenera), potem front-endu |
| Healthcheck | publiczny adres musi zwrócić wdrożony commit (`/version.json`, `/api/health`) i status bazy (`/api/health/ready`) |

Infrastrukturę stawiają skrypty w `config/azure/` (sieć i baza, rejestr i tożsamości, aplikacje, zamknięcie dostępu, weryfikacja zabezpieczeń, monitoring, budżet).

## Struktura repozytorium

```
.
├── README.md        przewodnik po projekcie
├── .github/         CI, CD i konfiguracja Dependabota
├── backend/         API (FastAPI): routers, services, repositories, models, schemas, core, testy
├── frontend/        aplikacja React (Vite), Dockerfile, szablon nginx
├── e2e/             testy API i E2E (Playwright)
├── config/          wzór zmiennych środowiskowych i skrypty infrastruktury Azure
└── docs/            dokumentacja: API
```

## Czysty kod i sekrety

| Zasada | Realizacja |
|---|---|
| Brak sekretów w Git | `.env`, `*.db`, `.venv`, `node_modules` w `.gitignore`. W repozytorium są tylko wzory `.env.example` z pustymi lub przykładowymi wartościami. Gitleaks przeszukuje całą historię przy każdym pushu |
| Konfiguracja ze środowiska | brak adresów, haseł i kluczy w kodzie. Aplikacja nie uruchomi się bez `DATABASE_URL` i `JWT_SECRET` (min. 32 znaki) |
| Sekrety w chmurze | sekrety aplikacji Container Apps, logowanie CD przez OIDC bez haseł, tożsamości zarządzane do rejestru i magazynu |
| Hasła użytkowników | tylko hashe Argon2id, hasło nigdy nie jest zwracane ani logowane |
| Czysta architektura | warstwy routers, services, repositories, walidacja po stronie klienta (Zod) i serwera (Pydantic), jednolity format błędów |
| Zależności | pliki blokady, `pip-audit`, `npm audit` i Dependabot sprawdzane w CI |
| Historia zmian | małe commity w konwencji `feat`, `fix`, `docs`, `ci`, `test`, zmiany przez Pull Requesty z wymaganymi kontrolami |
