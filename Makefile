.DEFAULT_GOAL := up

up:
	./run.sh

down:
	docker compose down -v

logs:
	docker compose logs -f --tail=200
